// Package op は、OpenID Provider の HTTP のエンドポイントである。net/http の Handler として使う。
//
// 応答の状態コード、エラーコード、ヘッダーの値は生成した規則が決め、ここではリクエストの読み取りと、応答の書き出しだけを行う。
// TLS は、このハンドラーの手前で終端するか、http.Server で終端する。
//
// http.ServeMux は、パスを整えてリダイレクトする。/token/ や //token を 404 とするには、ServeMux を通さずにこのハンドラーを呼ぶ。
// http.Server は、"OPTIONS *" には自分で 200 を返す。
package op

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"regexp"
	"slices"
	"strconv"
	"strings"

	"github.com/iwasa-kosui/saniwa/generated/go/jose"
	"github.com/iwasa-kosui/saniwa/generated/go/session"
	"github.com/iwasa-kosui/saniwa/generated/go/standard"
	"github.com/iwasa-kosui/saniwa/generated/go/std"
	"github.com/iwasa-kosui/saniwa/generated/go/value"
)

const (
	browserCookie       = "__Host-op_browser"
	maxAgeLimit         = 86_400
	defaultMaxBodyBytes = 65_536
	discoverySuffix     = "/.well-known/openid-configuration"
)

var (
	formTypePattern = regexp.MustCompile(`^(?i:application/x-www-form-urlencoded) *(?:;|$)`)
	bearerPattern   = regexp.MustCompile(`(?is)^bearer(?: +(.*))?$`)
	digitsPattern   = regexp.MustCompile(`^[0-9]+$`)
)

// Response は、HTTP の応答である。
type Response struct {
	Status int
	Header http.Header
	Body   []byte
}

// Send は、応答を書き出す。Content-Type が無ければ、推測せずに、無いまま返す。
func (r Response) Send(w http.ResponseWriter) {
	header := w.Header()
	for name, values := range r.Header {
		header[http.CanonicalHeaderKey(name)] = slices.Clone(values)
	}
	if _, found := header["Content-Type"]; !found {
		header["Content-Type"] = nil
	}
	header.Set("Content-Length", strconv.Itoa(len(r.Body)))
	w.WriteHeader(r.Status)
	// 接続が切れていれば失敗する。返す相手がいないので、何もしない
	_, _ = w.Write(r.Body)
}

// with は、元の応答を変えずに、ヘッダーを加えた応答を返す。
func (r Response) with(name, text string) Response {
	header := r.Header.Clone()
	if header == nil {
		header = http.Header{}
	}
	header.Add(name, text)
	return Response{Status: r.Status, Header: header, Body: r.Body}
}

// Interaction は、利用者に求める操作である。画面は Host が作る。
type Interaction struct {
	RequestID session.RequestId
	Operation session.Operation
	Request   session.AuthRequest
}

// Host は、OP を組み込む側の処理である。
type Host struct {
	// Interact は、操作の画面を返す。画面から操作の結果を受け取ったら、Login などの操作を呼ぶ。
	// 画面のフォームには、CSRF を防ぐ値を Host が付ける。
	Interact func(ctx context.Context, interaction Interaction) (Response, error)
	// Claims は、UserInfo で返すクレームの値を渡す。names は、利用者が同意した範囲のクレームである。ほかの名前の値は、渡しても返さない。
	// 値の無いクレームは省く。JSON にすると null か空文字列になる値も、無いものとする。
	// アカウントがもう無ければ found を false にする。アクセストークンは使えなくなる。
	Claims func(ctx context.Context, account session.AccountId, names value.Set[session.ClaimName]) (claims map[string]any, found bool, err error)
	// ShowError は、リダイレクトできない失敗の画面を返す。nil なら、文字だけの応答を返す。
	ShowError func(page session.ErrorPage) Response
	// OnError は、予期しない失敗を記録する。利用者には理由を返さない。並行に呼ばれる。
	OnError func(err error)
}

// Signer は、ID Token の署名である。jose.RS256 が満たす。
type Signer interface {
	// Algorithm は、メタデータの id_token_signing_alg_values_supported にある名前を返す。
	Algorithm() string
	// Sign は、claims を JSON にして、JWT として署名する。
	Sign(ctx context.Context, claims any) (string, error)
	// Verify は、この OP が署名した JWT なら、内容を返す。
	Verify(jwt string) (claims map[string]any, ok bool)
	// JWKS は、公開する鍵の組を返す。
	JWKS() jose.JWKSet
}

// Options は、New に渡すものである。
type Options struct {
	Plugins standard.Plugins
	Config  session.Config
	Signer  Signer
	Host    Host
	// MaxBodyBytes は、読み込む本文のバイト数の上限である。0 なら 65536 とする。
	MaxBodyBytes int64
}

// CreateClientSecret は、新しい client_secret を作る。secret は、クライアントに1回だけ渡す。登録には digest を使う。
func CreateClientSecret(plugins standard.Plugins) (secret session.ClientSecret, digest session.SecretDigest, err error) {
	secret, err = session.ParseClientSecret(plugins.NewID())
	if err != nil {
		return session.ClientSecret{}, session.SecretDigest{}, err
	}
	return secret, plugins.Externs.DigestClientSecret(secret), nil
}

// Reason は、操作を拒否した理由である。session.Refusal の値か、UnknownRequest である。
type Reason string

// UnknownRequest は、認可リクエストが無いことを表す。
const UnknownRequest Reason = "UnknownRequest"

// Acted は、画面での操作の結果である。Responded か Refused である。
type Acted interface{ isActed() }

// Responded は、ブラウザに返す応答である。
type Responded struct{ Response Response }

// Refused は、操作を拒否したことを表す。状態は変わらない。
type Refused struct{ Reason Reason }

func (Responded) isActed() {}
func (Refused) isActed()   {}

type endpoint func(r *http.Request, query, body string) (Response, error)

// Provider は、認可、トークン、UserInfo、JWK Set、メタデータのエンドポイントである。ほかのパスには 404 を返す。New で作る。
type Provider struct {
	options  Options
	core     *session.Provider
	provider *standard.Provider
	routes   map[string]endpoint
}

// New は、設定が条件に反すればエラーを返す。プラグインに書き忘れがあれば panic する。
func New(options Options) (*Provider, error) {
	if options.Signer == nil || options.Host.Interact == nil || options.Host.Claims == nil {
		panic("プラグインが足りません")
	}
	if options.MaxBodyBytes < 0 {
		return nil, errors.New("本文の上限が負です")
	}
	if options.MaxBodyBytes == 0 {
		options.MaxBodyBytes = defaultMaxBodyBytes
	}
	provider, err := standard.New(options.Plugins, options.Config)
	if err != nil {
		return nil, err
	}
	core, err := session.New(options.Plugins.Externs, options.Config)
	if err != nil {
		return nil, err
	}
	metadata := core.ProviderMetadata()
	algorithm, err := session.ParseMetadataValue(options.Signer.Algorithm())
	if err != nil || !metadata.IdTokenSigningAlgValuesSupported.Has(algorithm) {
		return nil, fmt.Errorf("署名のアルゴリズム %s は、メタデータにありません", options.Signer.Algorithm())
	}
	p := &Provider{options: options, core: core, provider: provider, routes: map[string]endpoint{}}
	authorizationPath := pathOf(metadata.AuthorizationEndpoint)
	for _, route := range []struct {
		path   string
		handle endpoint
	}{
		{authorizationPath, p.authorizationEndpoint(authorizationPath)},
		{pathOf(metadata.TokenEndpoint), p.tokenEndpoint},
		{pathOf(metadata.UserinfoEndpoint), p.userInfoEndpoint},
		{pathOf(metadata.JwksUri), published(func() any { return options.Signer.JWKS() })},
		{strings.TrimSuffix(pathOf(metadata.Issuer), "/") + discoverySuffix, published(func() any { return metadataOf(metadata) })},
	} {
		if _, found := p.routes[route.path]; found {
			return nil, errors.New("エンドポイントのパスが重なっています")
		}
		p.routes[route.path] = route.handle
	}
	return p, nil
}

// ServeHTTP は、応答の作成に失敗したときは、理由を利用者に返さず、Host.OnError にだけ渡す。
func (p *Provider) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if strings.ContainsFunc(r.RequestURI, func(c rune) bool { return c <= ' ' || c >= 0x7f }) {
		// RFC 9112 Section 3.2: 符号化していない文字を含むリクエストターゲットは、受け付けない。net/http は通す
		text(http.StatusBadRequest, "Bad Request").with("Connection", "close").Send(w)
		return
	}
	body, err := io.ReadAll(io.LimitReader(r.Body, p.options.MaxBodyBytes+1))
	switch {
	case err != nil:
		p.report(err)
		text(http.StatusBadRequest, "Bad Request").with("Connection", "close").Send(w)
	case int64(len(body)) > p.options.MaxBodyBytes:
		text(http.StatusRequestEntityTooLarge, "Content Too Large").with("Connection", "close").Send(w)
	default:
		p.respond(r, repaired(body)).Send(w)
	}
}

func (p *Provider) respond(r *http.Request, body string) (response Response) {
	// r.URL のパスは復号してあるので、受け取ったままのリクエストターゲットを使う
	path, query, _ := strings.Cut(r.RequestURI, "?")
	handle, found := p.routes[path]
	if !found {
		return text(http.StatusNotFound, "Not Found")
	}
	defer func() {
		switch reason := recover(); reason {
		case nil:
		case http.ErrAbortHandler:
			panic(reason)
		default:
			response = p.failed(fmt.Errorf("panic: %v", reason))
		}
	}()
	response, err := handle(r, query, body)
	if err != nil {
		return p.failed(err)
	}
	return response
}

func (p *Provider) report(err error) {
	if p.options.Host.OnError != nil {
		p.options.Host.OnError(err)
	}
}

func (p *Provider) failed(err error) Response {
	p.report(err)
	return text(http.StatusInternalServerError, "Internal Server Error").with("Cache-Control", session.NoStore().String())
}

func text(status int, body string) Response {
	return Response{Status: status, Header: http.Header{"Content-Type": {"text/plain; charset=utf-8"}}, Body: []byte(body)}
}

func jsonOf(status int, item any) (Response, error) {
	body, err := jose.Marshal(item)
	if err != nil {
		return Response{}, err
	}
	return Response{Status: status, Header: http.Header{"Content-Type": {"application/json"}}, Body: body}, nil
}

func notAllowed(allow string) (Response, error) {
	return text(http.StatusMethodNotAllowed, "Method Not Allowed").with("Allow", allow), nil
}

func statusOf(status value.Int) int { return int(status.Int64()) }

// firstHeader は、同じ名前のヘッダーが並べば、最初のものだけを使う。
func firstHeader(r *http.Request, name string) (string, bool) {
	values := r.Header[name]
	if len(values) == 0 {
		return "", false
	}
	return latin1(values[0]), true
}

func isForm(r *http.Request) bool {
	contentType, _ := firstHeader(r, "Content-Type")
	return formTypePattern.MatchString(contentType)
}

// browserOf は、Cookie の値を秘密とし、保存する状態に渡すダイジェストだけを返す。
func (p *Provider) browserOf(r *http.Request) (session.BrowserId, bool) {
	for _, pair := range strings.Split(latin1(strings.Join(r.Header["Cookie"], "; ")), ";") {
		name, id, found := strings.Cut(strings.Trim(pair, " \t\n\v\f\r\u00a0"), "=")
		if !found || name != browserCookie {
			continue
		}
		secret, err := session.ParseBrowserSecret(id)
		if err != nil {
			return session.BrowserId{}, false
		}
		return p.core.BrowserIdOf(secret), true
	}
	return session.BrowserId{}, false
}

func (p *Provider) showError(page session.ErrorPage) Response {
	if p.options.Host.ShowError != nil {
		return p.options.Host.ShowError(page)
	}
	return text(statusOf(page.Status), "認可リクエストを処理できません: "+string(page.Reason)).with("Cache-Control", session.NoStore().String())
}

func redirectResponse(redirect session.AuthorizationRedirect) Response {
	parameters := []parameter{}
	switch result := redirect.Result.(type) {
	case session.AuthorizationResultCodeIssued:
		parameters = append(parameters, parameter{"code", result.Value.Reveal()})
	case session.AuthorizationResultErrorReturned:
		parameters = append(parameters, parameter{"error", result.Value.String()})
	default:
		panic(value.Unexpected(result))
	}
	if state, ok := redirect.ClientState.Get(); ok {
		parameters = append(parameters, parameter{"state", state.String()})
	}
	parameters = append(parameters, parameter{"iss", redirect.Issuer.String()})
	return Response{Status: statusOf(redirect.Status), Header: http.Header{
		"Location":        {withParameters(redirect.Destination.String(), parameters)},
		"Cache-Control":   {session.NoStore().String()},
		"Referrer-Policy": {"no-referrer"},
	}}
}

type view struct {
	request  session.AuthRequest
	response session.AuthorizationResponse
	next     session.Decision // 操作待ちでなければ nil
}

func (p *Provider) viewOf(ctx context.Context, requestID session.RequestId, issued value.Option[session.AuthorizationCode]) (view, error) {
	var seen view
	found := false
	err := p.options.Plugins.Store.Update(ctx, func(state session.SessionState) (session.SessionState, bool) {
		seen, found = view{}, false
		if !state.Requests.Has(requestID) {
			return state, false
		}
		request := state.Requests.Get(requestID)
		response := p.core.AuthorizationResponse(request, issued)
		var next session.Decision
		if interact, ok := response.(session.AuthorizationResponseInteract); ok {
			loggedIn := value.MapOf[session.AccountId, value.Int]()
			if state.Sessions.Has(request.Browser) {
				loggedIn = state.Sessions.Get(request.Browser)
			}
			given := session.Context{Accounts: state.Accounts, Session: loggedIn, Consents: state.Consents}
			next = p.core.NextOperation(request, interact.Value, given, p.options.Plugins.Clock())
		}
		seen, found = view{request: request, response: response, next: next}, true
		return state, false
	})
	if err == nil && !found {
		err = errors.New("認可リクエストがありません")
	}
	return seen, err
}

// advance は、操作が残っていれば画面を、終わっていれば認可応答を返す。
// 認可コードは保存しないため、発行した操作の入力から issued に渡し、この場でだけ返す。
func (p *Provider) advance(ctx context.Context, requestID session.RequestId, issued value.Option[session.AuthorizationCode]) (Response, error) {
	// コードの発行の直前に認証が古くなれば、発行は拒否され、もう一度操作を求める
	for range 3 {
		seen, err := p.viewOf(ctx, requestID, issued)
		if err != nil {
			return Response{}, err
		}
		switch response := seen.response.(type) {
		case session.AuthorizationResponseRedirect:
			return redirectResponse(response.Value), nil
		case session.AuthorizationResponseShowError:
			return p.showError(response.Value), nil
		case session.AuthorizationResponseInteract:
			if needed, ok := seen.next.(session.DecisionNeedsOperation); ok {
				return p.options.Host.Interact(ctx, Interaction{RequestID: requestID, Operation: needed.Value, Request: seen.request})
			}
		default:
			panic(value.Unexpected(response))
		}
		completed, err := p.provider.CompleteAction(ctx, standard.CompleteActionInput{Rid: requestID})
		if err != nil {
			return Response{}, err
		}
		if value.Is[session.CompleteActionOutcomeApplied](completed.Outcome) {
			issued = value.Some(completed.Params.AuthorizationCode)
		}
	}
	return Response{}, errors.New("認可リクエストを完了できません")
}

func (p *Provider) hintOf(f *form) value.Option[session.AccountId] {
	jwt, ok := f.raw("id_token_hint")
	if !ok {
		return value.None[session.AccountId]()
	}
	claims, verified := p.options.Signer.Verify(jwt)
	subject, isText := claims["sub"].(string)
	account, err := session.ParseAccountId(subject)
	if !verified || !isText || err != nil || claims["iss"] != p.options.Config.Issuer.String() {
		f.malformed = true
		return value.None[session.AccountId]()
	}
	return value.Some(account)
}

// maxAgeOf は、上限を超える値を、上限として扱う。認証を求める間隔は、要求より長くならない。
func maxAgeOf(f *form) value.Option[session.Duration] {
	given, ok := f.raw("max_age")
	if !ok {
		return value.None[session.Duration]()
	}
	if !digitsPattern.MatchString(given) {
		f.malformed = true
		return value.None[session.Duration]()
	}
	// 数字だけなので、失敗するのは、int64 の範囲を超えるときだけである
	seconds, err := strconv.ParseInt(given, 10, 64)
	if err != nil {
		seconds = maxAgeLimit
	}
	return value.Some(value.Must(session.ParseDuration(min(seconds, maxAgeLimit))))
}

func requestObjectOf(f *form) session.RequestObjectUse {
	if _, ok := f.raw("request"); ok {
		return session.RequestObjectUseRequest
	}
	if _, ok := f.raw("request_uri"); ok {
		return session.RequestObjectUseRequestUri
	}
	return session.RequestObjectUseAbsent
}

func (p *Provider) authorizationEndpoint(path string) endpoint {
	return func(r *http.Request, query, body string) (Response, error) {
		switch {
		case r.Method == http.MethodGet:
			return p.authorize(r, query)
		case r.Method != http.MethodPost:
			return notAllowed("GET, POST")
		case !isForm(r):
			return text(http.StatusUnsupportedMediaType, "Unsupported Media Type"), nil
		default:
			// ほかのサイトからの POST には、SameSite=Lax の Cookie が付かない。GET に変えて、同じブラウザとして扱う
			return Response{Status: statusOf(session.RedirectStatus()), Header: http.Header{
				"Location":      {path + "?" + headerSafe(body)},
				"Cache-Control": {session.NoStore().String()},
			}}, nil
		}
	}
}

// headerSafe は、ヘッダーに書けない文字と "#" だけを符号化する。すでに符号化した値は変えない。
func headerSafe(body string) string {
	var safe strings.Builder
	for i := range len(body) {
		if c := body[i]; c > ' ' && c < 0x7f && c != '#' {
			safe.WriteByte(c)
		} else {
			fmt.Fprintf(&safe, "%%%02X", c)
		}
	}
	return safe.String()
}

func (p *Provider) authorize(r *http.Request, query string) (Response, error) {
	f := parseForm(query)
	client, ok := read(f, "client_id", session.ParseClientId).Get()
	if !ok {
		return p.showError(p.core.ErrorPage(session.PageReasonUnknownClient)), nil
	}
	uri, ok := read(f, "redirect_uri", session.ParseRedirectUri).Get()
	if !ok {
		return p.showError(p.core.ErrorPage(session.PageReasonMismatchedRedirectUri)), nil
	}
	if mode, ok := f.raw("response_mode"); ok && mode != "query" {
		f.malformed = true
	}
	browser, known := p.browserOf(r)
	var created session.BrowserSecret // known なら使わない
	if !known {
		secret, err := session.ParseBrowserSecret(p.options.Plugins.NewID())
		if err != nil {
			return Response{}, err
		}
		created, browser = secret, p.core.BrowserIdOf(secret)
	}
	input := standard.StartRequestActionInput{
		Browser:         browser,
		Client:          client,
		Uri:             uri,
		Raw:             readOrEmpty(f, "prompt", session.ParsePromptParam),
		MaxAge:          maxAgeOf(f),
		Hint:            p.hintOf(f),
		Challenge:       read(f, "code_challenge", session.ParseCodeChallenge),
		ChallengeMethod: readOrEmpty(f, "code_challenge_method", session.ParseChallengeMethodParam),
		Nonce:           read(f, "nonce", session.ParseNonce),
		ClientState:     read(f, "state", session.ParseClientState),
		ResponseType:    readOrEmpty(f, "response_type", session.ParseResponseTypeParam),
		Scope:           readOrEmpty(f, "scope", session.ParseScopeParam),
		RequestObject:   requestObjectOf(f),
	}
	// すべてのパラメーターを読み終えてから決まる
	input.Malformed = f.malformed
	started, err := p.provider.StartRequestAction(r.Context(), input)
	if err != nil {
		return Response{}, err
	}
	if !value.Is[session.StartRequestActionOutcomeApplied](started.Outcome) {
		return Response{}, errors.New("認可リクエストを開始できません")
	}
	response, err := p.advance(r.Context(), started.Params.Rid, value.Some(started.Params.AuthorizationCode))
	if err != nil || known {
		return response, err
	}
	return response.with("Set-Cookie", browserCookie+"="+created.Reveal()+"; Path=/; Secure; HttpOnly; SameSite=Lax"), nil
}

func (p *Provider) tokenError(reason session.TokenError) (Response, error) {
	r := p.core.TokenErrorResponse(reason)
	response, err := jsonOf(statusOf(r.Status), struct {
		Error string `json:"error"`
	}{r.Error.String()})
	if err != nil {
		return Response{}, err
	}
	if challenge, ok := r.Challenge.Get(); ok {
		response = response.with("WWW-Authenticate", challenge.String())
	}
	return response.with("Cache-Control", r.CacheControl.String()).with("Pragma", r.Pragma.String()), nil
}

func (p *Provider) tokenEndpoint(r *http.Request, _, body string) (Response, error) {
	if r.Method != http.MethodPost {
		return notAllowed("POST")
	}
	f := parseForm(body)
	if !isForm(r) {
		f.malformed = true
	}
	authorization, given := firstHeader(r, "Authorization")
	client := clientOf(authorization, given, f)
	params := session.TokenParams{
		Client:      client.client,
		Credentials: client.credentials,
		GrantType:   readOrEmpty(f, "grant_type", session.ParseGrantTypeParam),
		Code:        read(f, "code", session.ParseAuthorizationCode),
		RedirectUri: read(f, "redirect_uri", session.ParseRedirectUri),
		Verifier:    read(f, "code_verifier", session.ParseCodeVerifier),
	}
	// すべてのパラメーターを読み終えてから決まる
	params.Malformed = f.malformed
	checked, reason, ok := p.core.CheckTokenRequest(params).Get()
	if !ok {
		return p.tokenError(reason)
	}
	exchanged, err := p.provider.ExchangeAction(r.Context(), standard.ExchangeActionInput{
		CodeId: checked.Code, Client: checked.Input.Client, Credentials: checked.Input.Credentials, Uri: checked.Input.RedirectUri, Verifier: checked.Input.Verifier,
	})
	if err != nil {
		return Response{}, err
	}
	switch outcome := exchanged.Outcome.(type) {
	case session.ExchangeActionOutcomeNotApplicable:
		return p.tokenError(p.core.TokenErrorOf(value.None[session.ExchangeError]()))
	case session.ExchangeActionOutcomeRefused:
		return p.tokenError(p.core.TokenErrorOf(value.Some(outcome.Value)))
	case session.ExchangeActionOutcomeAppliedWithError:
		return p.tokenError(p.core.TokenErrorOf(value.Some(outcome.Value.Error)))
	case session.ExchangeActionOutcomeApplied:
		accessToken := exchanged.Params.AccessToken
		return p.issued(r.Context(), accessToken, outcome.Value.Tokens.Get(p.core.TokenIdOf(accessToken)), outcome.Value.Clock)
	default:
		panic(value.Unexpected(outcome))
	}
}

func (p *Provider) issued(ctx context.Context, accessToken session.AccessToken, token session.Token, now value.Int) (Response, error) {
	idToken, err := p.options.Signer.Sign(ctx, claimsOf(token.IdToken))
	if err != nil {
		return Response{}, err
	}
	r := p.core.TokenResponse(accessToken, token, now)
	response, err := jsonOf(statusOf(r.Status), struct {
		AccessToken string `json:"access_token"`
		TokenType   string `json:"token_type"`
		ExpiresIn   int64  `json:"expires_in"`
		Scope       string `json:"scope"`
		IDToken     string `json:"id_token"`
	}{r.AccessToken.Reveal(), r.TokenType.String(), r.ExpiresIn.Int64(), strings.Join(sorted(r.Scope), " "), idToken})
	if err != nil {
		return Response{}, err
	}
	return response.with("Cache-Control", r.CacheControl.String()).with("Pragma", r.Pragma.String()), nil
}

// published は、ブラウザの JavaScript のクライアントからも読めるようにする。
func published(item func() any) endpoint {
	return func(r *http.Request, _, _ string) (Response, error) {
		if r.Method != http.MethodGet {
			return notAllowed("GET")
		}
		response, err := jsonOf(http.StatusOK, item())
		if err != nil {
			return Response{}, err
		}
		return response.with("Access-Control-Allow-Origin", "*"), nil
	}
}

// shared は、Cookie を使わないので、どのオリジンにも応答を読ませる。
func shared(r Response) Response {
	return r.with("Access-Control-Allow-Origin", "*").with("Access-Control-Expose-Headers", "WWW-Authenticate")
}

func (p *Provider) bearerError(reason session.BearerError) Response {
	r := p.core.BearerErrorResponse(reason)
	return shared(Response{Status: statusOf(r.Status), Header: http.Header{
		"Www-Authenticate": {r.Challenge.String()},
		"Cache-Control":    {r.CacheControl.String()},
	}})
}

// bearerOf は、Authorization ヘッダーが Bearer なら、続く値を返す。ほかの方式は、アクセストークンの無いリクエストとして扱う。
func bearerOf(r *http.Request) (string, bool) {
	authorization, _ := firstHeader(r, "Authorization")
	found := bearerPattern.FindStringSubmatch(authorization)
	if found == nil {
		return "", false
	}
	return found[1], true
}

func presentedOf(r *http.Request, query, body string) session.BearerParams {
	if r.Method != http.MethodPost || !isForm(r) {
		body = ""
	}
	f := parseForm(body)
	text, inHeader := bearerOf(r)
	params := session.BearerParams{
		Malformed: f.malformed || parseForm(query).has("access_token") || inHeader && f.has("access_token"),
		Token:     session.PresentedTokenNoToken{},
	}
	given := inHeader
	if !inHeader {
		text, given = f.raw("access_token")
	}
	if !given {
		return params
	}
	if token, err := session.ParseAccessToken(text); err == nil {
		params.Token = session.PresentedTokenReadableToken{Value: token}
	} else {
		params.Token = session.PresentedTokenUnreadableToken{}
	}
	return params
}

func (p *Provider) userInfoEndpoint(r *http.Request, query, body string) (Response, error) {
	switch r.Method {
	case http.MethodOptions:
		return Response{Status: http.StatusNoContent, Header: http.Header{
			"Access-Control-Allow-Origin":  {"*"},
			"Access-Control-Allow-Methods": {"GET, POST"},
			"Access-Control-Allow-Headers": {"Authorization, Content-Type"},
		}}, nil
	case http.MethodGet, http.MethodPost:
		return p.userInfo(r, query, body)
	default:
		return notAllowed("GET, POST, OPTIONS")
	}
}

func (p *Provider) userInfo(r *http.Request, query, body string) (Response, error) {
	tokenID, reason, ok := p.core.CheckBearerRequest(presentedOf(r, query, body)).Get()
	if !ok {
		return p.bearerError(reason), nil
	}
	found := value.None[session.Token]()
	if err := p.options.Plugins.Store.Update(r.Context(), func(state session.SessionState) (session.SessionState, bool) {
		found = value.None[session.Token]()
		if state.Tokens.Has(tokenID) {
			found = value.Some(state.Tokens.Get(tokenID))
		}
		return state, false
	}); err != nil {
		return Response{}, err
	}
	info, reason, ok := p.core.UserInfo(found, p.options.Plugins.Clock()).Get()
	if !ok {
		return p.bearerError(reason), nil
	}
	claims, exists, err := p.options.Host.Claims(r.Context(), info.Subject, info.Claims)
	if err != nil {
		return Response{}, err
	}
	if !exists {
		return p.bearerError(session.BearerErrorInvalidToken), nil
	}
	released, err := releasedOf(info, claims)
	if err != nil {
		return Response{}, err
	}
	return shared(Response{Status: statusOf(info.Status), Header: http.Header{
		"Content-Type":  {"application/json"},
		"Cache-Control": {info.CacheControl.String()},
	}, Body: released}), nil
}

// releasedOf は、sub を先頭に、ほかのクレームを名前の順に並べた JSON を返す。同意した範囲に無い値と、値の無いクレームは含めない。
func releasedOf(info session.UserInfo, claims map[string]any) ([]byte, error) {
	subject, err := jose.Marshal(info.Subject.String())
	if err != nil {
		return nil, err
	}
	body := append([]byte(`{"sub":`), subject...)
	for _, name := range sorted(info.Claims) {
		text, err := jose.Marshal(claims[name])
		if err != nil {
			return nil, fmt.Errorf("クレーム %s を JSON にできません: %w", name, err)
		}
		if string(text) == "null" || string(text) == `""` {
			continue
		}
		body = append(append(body, `,"`+name+`":`...), text...)
	}
	return append(body, '}'), nil
}

type idTokenClaims struct {
	Iss      string `json:"iss"`
	Sub      string `json:"sub"`
	Aud      string `json:"aud"`
	Exp      int64  `json:"exp"`
	Iat      int64  `json:"iat"`
	AuthTime int64  `json:"auth_time"`
	// Nonce は、空にならないので、空なら書かない
	Nonce string `json:"nonce,omitempty"`
}

func claimsOf(c session.IdTokenClaims) idTokenClaims {
	claims := idTokenClaims{
		Iss: c.Issuer.String(), Sub: c.Subject.String(), Aud: c.Audience.String(),
		Exp: c.ExpiresAt.Int64(), Iat: c.IssuedAt.Int64(), AuthTime: c.AuthTime.Int64(),
	}
	if nonce, ok := c.Nonce.Get(); ok {
		claims.Nonce = nonce.String()
	}
	return claims
}

type providerMetadata struct {
	Issuer                                     string   `json:"issuer"`
	AuthorizationEndpoint                      string   `json:"authorization_endpoint"`
	TokenEndpoint                              string   `json:"token_endpoint"`
	UserinfoEndpoint                           string   `json:"userinfo_endpoint"`
	JwksURI                                    string   `json:"jwks_uri"`
	ScopesSupported                            []string `json:"scopes_supported"`
	ClaimsSupported                            []string `json:"claims_supported"`
	ResponseTypesSupported                     []string `json:"response_types_supported"`
	ResponseModesSupported                     []string `json:"response_modes_supported"`
	GrantTypesSupported                        []string `json:"grant_types_supported"`
	SubjectTypesSupported                      []string `json:"subject_types_supported"`
	IDTokenSigningAlgValuesSupported           []string `json:"id_token_signing_alg_values_supported"`
	TokenEndpointAuthMethodsSupported          []string `json:"token_endpoint_auth_methods_supported"`
	CodeChallengeMethodsSupported              []string `json:"code_challenge_methods_supported"`
	PromptValuesSupported                      []string `json:"prompt_values_supported"`
	RequestParameterSupported                  bool     `json:"request_parameter_supported"`
	RequestURIParameterSupported               bool     `json:"request_uri_parameter_supported"`
	AuthorizationResponseIssParameterSupported bool     `json:"authorization_response_iss_parameter_supported"`
}

func metadataOf(m session.ProviderMetadata) providerMetadata {
	return providerMetadata{
		Issuer:                                     m.Issuer.String(),
		AuthorizationEndpoint:                      m.AuthorizationEndpoint.String(),
		TokenEndpoint:                              m.TokenEndpoint.String(),
		UserinfoEndpoint:                           m.UserinfoEndpoint.String(),
		JwksURI:                                    m.JwksUri.String(),
		ClaimsSupported:                            sorted(m.ClaimsSupported),
		ScopesSupported:                            sorted(m.ScopesSupported),
		ResponseTypesSupported:                     sorted(m.ResponseTypesSupported),
		ResponseModesSupported:                     sorted(m.ResponseModesSupported),
		GrantTypesSupported:                        sorted(m.GrantTypesSupported),
		SubjectTypesSupported:                      sorted(m.SubjectTypesSupported),
		IDTokenSigningAlgValuesSupported:           sorted(m.IdTokenSigningAlgValuesSupported),
		TokenEndpointAuthMethodsSupported:          sorted(m.TokenEndpointAuthMethodsSupported),
		CodeChallengeMethodsSupported:              sorted(m.CodeChallengeMethodsSupported),
		PromptValuesSupported:                      sorted(m.PromptValuesSupported),
		RequestParameterSupported:                  m.RequestParameterSupported,
		RequestURIParameterSupported:               m.RequestUriParameterSupported,
		AuthorizationResponseIssParameterSupported: m.AuthorizationResponseIssParameterSupported,
	}
}

func sorted[T fmt.Stringer](items value.Set[T]) []string {
	texts := make([]string, 0, items.Len())
	for item := range items.All() {
		texts = append(texts, item.String())
	}
	slices.Sort(texts)
	return texts
}

// pathOf は、ブラウザが URL から作るパスを返す。"." と ".." の部分はたどる。
func pathOf(uri session.ServerUri) string {
	parts, _, ok := std.ParseURI(uri.String()).Get()
	if !ok {
		panic("設定の検査を通った URI を解釈できません")
	}
	path := []string{}
	segments := strings.Split(strings.TrimPrefix(parts.Path, "/"), "/")
	for i, segment := range segments {
		dots := strings.ReplaceAll(strings.ToLower(segment), "%2e", ".")
		if dots == ".." && len(path) > 0 {
			path = path[:len(path)-1]
		}
		if dots != "." && dots != ".." {
			path = append(path, segment)
		} else if i == len(segments)-1 {
			path = append(path, "")
		}
	}
	return "/" + strings.Join(path, "/")
}

// refusalOf は、拒否されていなければ false を返す。
func refusalOf(outcome any) (Reason, bool) {
	switch outcome := outcome.(type) {
	case session.LoginActionOutcomeApplied, session.SelectAccountActionOutcomeApplied, session.RegisterActionOutcomeApplied,
		session.ConsentActionOutcomeApplied, session.CancelActionOutcomeApplied:
		return "", false
	case session.LoginActionOutcomeNotApplicable, session.SelectAccountActionOutcomeNotApplicable, session.RegisterActionOutcomeNotApplicable,
		session.ConsentActionOutcomeNotApplicable, session.CancelActionOutcomeNotApplicable:
		return UnknownRequest, true
	case session.LoginActionOutcomeRefused:
		return Reason(outcome.Value), true
	case session.SelectAccountActionOutcomeRefused:
		return Reason(outcome.Value), true
	case session.RegisterActionOutcomeRefused:
		return Reason(outcome.Value), true
	case session.ConsentActionOutcomeRefused:
		return Reason(outcome.Value), true
	case session.CancelActionOutcomeRefused:
		return Reason(outcome.Value), true
	default:
		panic(value.Unexpected(outcome))
	}
}

func act[P, O any](p *Provider, r *http.Request, requestID string, run func(context.Context, session.RequestId, session.BrowserId) (standard.Executed[P, O], error)) (Acted, error) {
	actor, ok := p.browserOf(r)
	if !ok {
		return Refused{Reason(session.RefusalWrongBrowser)}, nil
	}
	rid, err := session.ParseRequestId(requestID)
	if err != nil {
		return Refused{UnknownRequest}, nil
	}
	executed, err := run(r.Context(), rid, actor)
	if err != nil {
		return nil, err
	}
	if reason, refused := refusalOf(executed.Outcome); refused {
		return Refused{reason}, nil
	}
	response, err := p.advance(r.Context(), rid, value.None[session.AuthorizationCode]())
	if err != nil {
		return nil, err
	}
	return Responded{response}, nil
}

// 画面での操作。操作したブラウザは Cookie から決める。account は、Host が本人であることを確かめてから渡す。
// 予期しない失敗はエラーで返す。エラーの内容は、利用者に返さない。

// Login は、利用者を認証したことを伝える。
func (p *Provider) Login(r *http.Request, requestID string, account session.AccountId) (Acted, error) {
	return act(p, r, requestID, func(ctx context.Context, rid session.RequestId, actor session.BrowserId) (standard.Executed[session.LoginActionInput, session.LoginActionOutcome], error) {
		return p.provider.LoginAction(ctx, session.LoginActionInput{Rid: rid, Actor: actor, Account: account})
	})
}

// SelectAccount は、利用者がアカウントを選んだことを伝える。
func (p *Provider) SelectAccount(r *http.Request, requestID string, account session.AccountId) (Acted, error) {
	return act(p, r, requestID, func(ctx context.Context, rid session.RequestId, actor session.BrowserId) (standard.Executed[session.SelectAccountActionInput, session.SelectAccountActionOutcome], error) {
		return p.provider.SelectAccountAction(ctx, session.SelectAccountActionInput{Rid: rid, Actor: actor, Account: account})
	})
}

// Register は、利用者がアカウントを作ったことを伝える。
func (p *Provider) Register(r *http.Request, requestID string, account session.AccountId) (Acted, error) {
	return act(p, r, requestID, func(ctx context.Context, rid session.RequestId, actor session.BrowserId) (standard.Executed[session.RegisterActionInput, session.RegisterActionOutcome], error) {
		return p.provider.RegisterAction(ctx, session.RegisterActionInput{Rid: rid, Actor: actor, Account: account})
	})
}

// Consent は、利用者が同意したことを伝える。
func (p *Provider) Consent(r *http.Request, requestID string) (Acted, error) {
	return act(p, r, requestID, func(ctx context.Context, rid session.RequestId, actor session.BrowserId) (standard.Executed[session.ConsentActionInput, session.ConsentActionOutcome], error) {
		return p.provider.ConsentAction(ctx, session.ConsentActionInput{Rid: rid, Actor: actor})
	})
}

// Cancel は、利用者が取り消したことを伝える。
func (p *Provider) Cancel(r *http.Request, requestID string) (Acted, error) {
	return act(p, r, requestID, func(ctx context.Context, rid session.RequestId, actor session.BrowserId) (standard.Executed[session.CancelActionInput, session.CancelActionOutcome], error) {
		return p.provider.CancelAction(ctx, session.CancelActionInput{Rid: rid, Actor: actor})
	})
}

// Logout は、このブラウザのアカウントをログアウトする。ブラウザが分からなければ、何もしない。
func (p *Provider) Logout(r *http.Request, account session.AccountId) error {
	browser, ok := p.browserOf(r)
	if !ok {
		return nil
	}
	_, err := p.provider.LogoutAction(r.Context(), session.LogoutActionInput{Browser: browser, Account: account})
	return err
}
