//! hyper のサーバーに、HTTP のプラグインをつなぐ。TLS は、このサーバーの手前で終端する。
//!
//! HTTP/1.1 の構文は hyper が読む。構文に反するリクエストには、hyper が 400 を返す。

use crate::http::{HttpRequest, HttpResponse};
use crate::jose::BoxError;
use http_body_util::{BodyExt, Full};
use hyper::body::{Bytes, Incoming};
use hyper::header::{CONNECTION, HeaderName, HeaderValue};
use hyper::server::conn::http1;
use hyper::service::service_fn;
use hyper::{HeaderMap, Request, Response, StatusCode};
use hyper_util::rt::{TokioIo, TokioTimer};
use std::convert::Infallible;
use std::sync::Arc;
use std::time::Duration;
use tokio::net::TcpListener;
use tokio::task::spawn_blocking;
use tokio::time::{sleep, timeout};

#[derive(Clone)]
pub struct ServerOptions {
    /// 読み込む本文のバイト数の上限
    pub max_body_bytes: usize,
    /// 本文を待つ時間の上限
    pub body_timeout: Duration,
    /// 予期しない失敗の記録。利用者には理由を返さない
    pub on_error: Arc<dyn Fn(BoxError) + Send + Sync>,
}

impl Default for ServerOptions {
    fn default() -> Self {
        Self { max_body_bytes: 65_536, body_timeout: Duration::from_secs(30), on_error: Arc::new(|_| {}) }
    }
}

/// 接続を受け付け、リクエストごとに `handle` を呼ぶ。future を破棄すれば、受け付けを終える。
///
/// `handle` は保存先や署名の応答を待つので、tokio の、待ってよいスレッドで実行する
pub async fn serve<F>(listener: TcpListener, handle: F, options: ServerOptions) -> Infallible
where
    F: Fn(&HttpRequest) -> HttpResponse + Send + Sync + 'static,
{
    let handle = Arc::new(handle);
    loop {
        let stream = match listener.accept().await {
            Ok((stream, _)) => stream,
            Err(error) => {
                // ファイル記述子が尽きたときは、空くまで待つ
                (options.on_error)(error.into());
                sleep(Duration::from_millis(100)).await;
                continue;
            }
        };
        let (handle, options) = (Arc::clone(&handle), options.clone());
        tokio::spawn(async move {
            let service = service_fn(move |request| respond(request, Arc::clone(&handle), options.clone()));
            // 接続の切断と、構文の誤りは、利用者の側の失敗なので記録しない
            let _ =
                http1::Builder::new().timer(TokioTimer::new()).serve_connection(TokioIo::new(stream), service).await;
        });
    }
}

async fn respond<F>(
    request: Request<Incoming>,
    handle: Arc<F>,
    options: ServerOptions,
) -> Result<Response<Full<Bytes>>, Infallible>
where
    F: Fn(&HttpRequest) -> HttpResponse + Send + Sync + 'static,
{
    let (head, body) = request.into_parts();
    let target = head.uri.to_string();
    // RFC 3986 Section 2: URI は ASCII の文字だけで書く。hyper は、符号化していない UTF-8 も通す
    if !target.is_ascii() {
        return Ok(closing(400, "Bad Request"));
    }
    let body = match timeout(options.body_timeout, read_body(body, options.max_body_bytes)).await {
        Ok(Ok(Some(body))) => body,
        Ok(Ok(None)) => return Ok(closing(413, "Content Too Large")),
        Ok(Err(_)) => return Ok(closing(400, "Bad Request")),
        Err(_) => return Ok(closing(408, "Request Timeout")),
    };
    let request = HttpRequest {
        method: head.method.as_str().to_owned(),
        target,
        headers: headers_of(&head.headers),
        // UTF-8 でないバイト列は置換文字になる。ASCII に限る値は形式の検査で拒否され、
        // code などの識別子は登録の無い値として扱われる
        body: String::from_utf8_lossy(&body).into_owned(),
    };
    let converted = match spawn_blocking(move || handle(&request)).await {
        Ok(response) => converted(response),
        Err(error) => Err(error.into()),
    };
    Ok(converted.unwrap_or_else(|error| {
        (options.on_error)(error);
        closing(500, "Internal Server Error")
    }))
}

/// 上限を超えれば `None`。応答を読まれる前に接続が切れないように、超えた分もしばらく読み捨てる
async fn read_body(mut body: Incoming, limit: usize) -> Result<Option<Vec<u8>>, hyper::Error> {
    let (mut bytes, mut size) = (vec![], 0_usize);
    while let Some(frame) = body.frame().await {
        let Ok(data) = frame?.into_data() else { continue };
        size = size.saturating_add(data.len());
        if size <= limit {
            bytes.extend_from_slice(&data);
        } else if size > limit.saturating_mul(16) {
            break;
        }
    }
    Ok((size <= limit).then_some(bytes))
}

/// 同じ名前のヘッダーを、Node.js と同じ規則でまとめる。1つしか許さない名前は、最初の値だけを使う
fn headers_of(headers: &HeaderMap) -> Vec<(String, String)> {
    let text = |value: &HeaderValue| -> String { value.as_bytes().iter().copied().map(char::from).collect() };
    let joined = |name: &HeaderName| {
        let values: Vec<String> = headers.get_all(name).iter().map(text).collect();
        match name.as_str() {
            "authorization" | "content-type" => values[0].clone(),
            "cookie" => values.join("; "),
            _ => values.join(", "),
        }
    };
    headers.keys().map(|name| (name.as_str().to_owned(), joined(name))).collect()
}

fn converted(given: HttpResponse) -> Result<Response<Full<Bytes>>, BoxError> {
    let mut response = Response::new(Full::from(given.body));
    *response.status_mut() = StatusCode::from_u16(given.status)?;
    for (name, value) in given.headers {
        response.headers_mut().append(HeaderName::try_from(name)?, HeaderValue::from_str(&value)?);
    }
    Ok(response)
}

fn closing(status: u16, body: &str) -> Response<Full<Bytes>> {
    let mut response = converted(HttpResponse::text(status, body)).expect("固定の応答は正しい");
    response.headers_mut().insert(CONNECTION, HeaderValue::from_static("close"));
    response
}
