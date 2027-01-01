import {
  applies, arm, because, bool, boolT, byDecision, constraint, fn1, fn2, fn3, fn4, fn5, fn8, ifElse, intT, letIn, mapOf, matchEnum, matchOption, matchSum, none,
  optionOf, setOf, some,
} from "../../src/dsl/core.ts";
import type { FnSpec, P, T } from "../../src/dsl/core.ts";
import { clientPresentation } from "./client-document.ts";
import { codeIdOf, requestBindingOf } from "./confidential-values.ts";
import * as dec from "./decisions.ts";
import { errorCodeOf, errorPage, pageReasonOf, redirectOf, successStatus } from "./http.ts";
import { recordedRequest, removedRequestCookies, requestCookieLimitFns } from "./request-cookie-limit.ts";
import * as rq from "./requirements.ts";
import { candidates, nextOperation, originMatches, registrationStillValid, requestFresh, selectableAccounts, soleCandidate } from "./rules.ts";
import {
  AccountId, AuthorizationCode, AuthorizationResponse, AuthorizationResponseInput, AuthorizationResult, AuthRequest, BrowserSecret, CompletionPage, ConsentScreen, Context,
  Failure, InteractionPage, LoginTarget, Operation, PageReason, PendingState, Refusal, RequestBindingId, RequestCookie, RequestId, RequestSecret, Screen, SignInResponse, StartResponse,
} from "./types.ts";

const param = <A>(name: string, t: T<A>): P<A> => [name, t];
const spec = (name: string, summary: string): FnSpec => ({ name, summary });

type ResponseX = ReturnType<typeof AuthorizationResponse.of>;

export const loginTargetOf = fn3(
  spec("loginTargetOf", "ログインの画面に、認証できるアカウントが決まっていれば必須として、ログイン済みが1つなら候補として渡す"),
  param("hint", optionOf(AccountId)),
  param("selected", optionOf(AccountId)),
  param("loggedIn", setOf(AccountId)),
  LoginTarget,
  (hint, selected, loggedIn) =>
    matchOption(
      selected,
      {
        Some: arm("chosen", (chosen) => LoginTarget.of("Required", chosen)),
        None: () =>
          matchOption(
            hint,
            {
              Some: arm("hinted", (hinted) => LoginTarget.of("Required", hinted)),
              None: () =>
                matchOption(
                  soleCandidate.call(loggedIn),
                  {
                    Some: arm("only", (only) => LoginTarget.of("Suggested", only)),
                    None: () => LoginTarget.of("AnyAccount"),
                  },
                  {
                    id: "session/response/login-suggested",
                    title: "必須のアカウントが無ければ、ログイン済みが1つのときはそのアカウントを候補とし、ほかは指定しない",
                    basis: [byDecision(dec.nextStepAfterRefusal)],
                  },
                ),
            },
            {
              id: "session/response/login-required-by-hint",
              title: "選択済みが無く id_token_hint があれば、そのアカウントを必須とする",
              basis: [byDecision(dec.candidatePriority)],
            },
          ),
      },
      {
        id: "session/response/login-required-by-selection",
        title: "選択済みのアカウントがあれば、そのアカウントを必須とする",
        basis: [byDecision(dec.selectedAccountOnly)],
      },
    ),
);

export const interactionScreen = fn4(
  spec("interactionScreen", "次に必要な操作の画面に、表示に必要な値だけを渡す"),
  param("operation", Operation),
  param("req", AuthRequest),
  param("pending", PendingState),
  param("ctx", Context),
  Screen,
  (operation, req, pending, ctx) => {
    const loggedIn = ctx.get("session").keys();
    const target = soleCandidate.call(candidates.call(req.get("idTokenHint"), pending.get("selected"), loggedIn));
    return matchEnum(
      operation,
      {
        Create: () => Screen.of("Create"),
        SelectAccount: () => Screen.of("SelectAccount", selectableAccounts.call(req.get("idTokenHint"), loggedIn)),
        Login: () => Screen.of("Login", loginTargetOf.call(req.get("idTokenHint"), pending.get("selected"), loggedIn)),
        Consent: () => Screen.of("Consent", ConsentScreen.make({ account: target, scopes: req.get("scopes") })),
      },
      {
        id: "session/response/screen-values",
        title: "画面には、操作の種類ごとに、表示に必要な値だけを渡す",
        basis: [byDecision(dec.nextStepAfterRefusal)],
      },
    );
  },
);

export const failureResponse = fn2(
  spec("failureResponse", "失敗したリクエストの応答を決める"),
  param("req", AuthRequest),
  param("failure", Failure),
  AuthorizationResponse,
  (req, failure): ResponseX =>
    matchSum(failure, {
      Redirected: because(
        {
          id: "session/http/redirect-error",
          title: "リダイレクトで返すと決めた失敗は、エラーを redirect_uri へ返す",
          basis: [applies(rq.rfcErrorCodes), byDecision(dec.responseAsData)],
        },
        arm("error", (error) => AuthorizationResponse.of("Redirect", redirectOf.call(req, AuthorizationResult.of("ErrorReturned", errorCodeOf.call(error))))),
      ),
      NotRedirected: because(
        {
          id: "session/http/no-redirect",
          title: "宛先を信頼できない失敗は、リダイレクトせずに返す",
          basis: [applies(rq.rfcRedirectErrorNoRedirect), byDecision(dec.errorPageStatus)],
        },
        arm("reason", (reason) => AuthorizationResponse.of("ShowError", errorPage.call(pageReasonOf.call(reason)))),
      ),
    }),
);

export const availableRequest = fn2(
  spec("availableRequest", "応答を決める対象のリクエストを返す。期限を過ぎたリクエストは、存在しないリクエストとして None にする"),
  param("request", optionOf(AuthRequest)),
  param("now", intT),
  optionOf(AuthRequest),
  (request, now) =>
    matchOption(request, {
      Some: arm("req", (req) =>
        ifElse(
          constraint(
            {
              id: "session/response/expired-as-unknown",
              title: "期限を過ぎたリクエストへの応答は、リクエストの状態によらず、存在しないリクエストへの応答と同じにする",
              basis: [byDecision(dec.expiredRequestScreen)],
            },
            requestFresh.call(req, now),
          ),
          some(req),
          none(AuthRequest),
        )),
      None: () => none(AuthRequest),
    }),
);

export const registrationWithdrawn = fn1(
  spec("registrationWithdrawn", "操作待ちのリクエストか、失敗をリダイレクトで返すと決めたリクエストで、クライアントが開始時の出どころのまま有効でないか判定する"),
  param("req", AuthRequest),
  boolT,
  (req) =>
    matchSum(req.get("state"), {
      Pending: () => registrationStillValid.call(req).not(),
      Issued: () => bool(false),
      Failed: arm("failure", (failure) =>
        matchSum(failure, {
          Redirected: () => registrationStillValid.call(req).not(),
          NotRedirected: () => bool(false),
        }, {
          id: "session/response/withdrawn-redirect",
          title: "失敗のリクエストは、リダイレクトで返すと決めたものだけを、クライアントの有効性で判定する",
          basis: [byDecision(dec.registrationSourceRecorded)],
        })),
    }, {
      id: "session/response/withdrawn-by-state",
      title: "発行済みのリクエストの応答は、クライアントの有効性で変えない",
      basis: [byDecision(dec.registrationSourceRecorded), byDecision(dec.codeShownOnce)],
    }),
);

export const authorizationResponse = fn1(
  spec(
    "authorizationResponse",
    "認可リクエストの状態と、操作したブラウザから、ブラウザに返す応答を決める。request には、識別子に対応するリクエストが無ければ None を渡す。期限を過ぎたリクエストには、存在しないリクエストと同じ応答を返す。操作待ちか、リダイレクトで返すと決めた失敗のリクエストで、クライアントが開始時の出どころのまま有効でなければ、リダイレクトせずに、理由を UnknownClient とする画面を返す。presented には、ブラウザが送ったリクエストの Cookie の値のダイジェストを渡し、Cookie が無ければ None を渡す。issued には、この操作で発行した認可コードを渡し、refusal には、この操作を拒否した理由を渡す。画面と発行の完了の要求の discovered は、文書で登録したクライアントのときだけ Some になる。discovered の値は clientPresentation が決める",
  ),
  param("input", AuthorizationResponseInput),
  AuthorizationResponse,
  (input) => {
    const unavailable = () => AuthorizationResponse.of("ShowError", errorPage.call(PageReason.of("UnknownRequest")));
    const responseFor = (req: ReturnType<typeof AuthRequest.make>): ResponseX =>
      matchSum(req.get("state"), {
        Pending: arm("pending", (pending) =>
          matchSum(nextOperation.call(req, pending, input.get("context"), input.get("now")), {
            NeedsOperation: arm("needed", (needed) =>
              AuthorizationResponse.of(
                "Interact",
                InteractionPage.make({
                  status: successStatus,
                  client: req.get("client"),
                  discovered: clientPresentation.call(req.get("client"), req.get("redirectUri")),
                  screen: interactionScreen.call(needed, req, pending, input.get("context")),
                  refusal: input.get("refusal"),
                }),
              )),
            Ready: () =>
              AuthorizationResponse.of("Complete", CompletionPage.make({ discovered: clientPresentation.call(req.get("client"), req.get("redirectUri")) })),
          }, {
            id: "session/response/next-step",
            title: "操作待ちなら、次に必要な操作の画面を返し、必要な操作が済んでいれば、発行の完了を求める",
            basis: [byDecision(dec.nextStepAfterRefusal), byDecision(dec.operationOrder)],
          })),
        Issued: arm("codeId", (codeId) => {
          const completed = AuthorizationResponse.of("ShowError", errorPage.call(PageReason.of("AlreadyCompleted")));
          return matchOption(input.get("issued"), {
            Some: arm("code", (code) =>
              ifElse(
                constraint(
                  {
                    id: "session/http/issued-code",
                    title: "返す認可コードは、このリクエストに発行したものに限る",
                    basis: [byDecision(dec.codeShownOnce)],
                  },
                  codeIdOf.call(code).eq(codeId),
                ),
                AuthorizationResponse.of("Redirect", redirectOf.call(req, AuthorizationResult.of("CodeIssued", code))),
                completed,
              )),
            None: because(
              {
                id: "session/http/already-completed",
                title: "発行した操作の応答でなければ、認可コードを返さず、完了したことを示す",
                basis: [byDecision(dec.codeShownOnce), byDecision(dec.storedDigests)],
              },
              () => completed,
            ),
          });
        }),
        Failed: arm("failure", (failure) => failureResponse.call(req, failure)),
      }, {
        id: "session/http/authorization-response",
        title: "操作待ちなら次の手順を求め、コードを発行したか失敗したら、その結果をブラウザに返す",
        basis: [byDecision(dec.responseAsData)],
      });
    return matchOption(availableRequest.call(input.get("request"), input.get("now")), {
      Some: arm("req", (req) =>
        ifElse(
          constraint(
            {
              id: "session/response/same-browser",
              title: "リクエストの状態に応じた応答は、開始時に発行した Cookie の値を示すブラウザにだけ返し、ほかのブラウザには固定の画面を返す",
              basis: [byDecision(dec.sameBrowser), byDecision(dec.fixedScreenForOtherBrowser)],
            },
            originMatches.call(input.get("presented"), req),
          ),
          letIn("answered", responseFor(req), (answered) =>
            ifElse(
              constraint(
                {
                  id: "session/response/registration-withdrawn",
                  title: "開始時の出どころでクライアントが有効でないリクエストには、操作の画面も失敗のリダイレクトも返さず、未知のクライアントの画面を返す",
                  basis: [byDecision(dec.registrationSourceRecorded)],
                },
                registrationWithdrawn.call(req),
              ),
              AuthorizationResponse.of("ShowError", errorPage.call(PageReason.of("UnknownClient"))),
              answered,
            )),
          unavailable(),
        )),
      None: because(
        {
          id: "session/response/unknown-request",
          title: "存在しないリクエストの識別子には、固定の画面を返す",
          basis: [byDecision(dec.fixedScreenForOtherBrowser)],
        },
        () => unavailable(),
      ),
    });
  },
);

// startResponse の中に書くと、生成した Java のコンパイル中に javac 21.0.2 が異常終了する
export const requestCookieOf = fn3(
  spec("requestCookieOf", "認可リクエストの開始の応答に含める、リクエストの Cookie の値と Max-Age を決める。リクエストが操作待ちで、値のダイジェストが記録した値と一致すれば、開始を呼び直したときも値を返す。Max-Age は、期限までの残り秒数である"),
  param("request", optionOf(AuthRequest)),
  param("secret", RequestSecret),
  param("now", intT),
  optionOf(RequestCookie),
  (request, secret, now) =>
    matchOption(request, {
      Some: because(
        {
          id: "session/response/request-cookie-max-age",
          title: "リクエストの Cookie の値を返すときは、期限までの残り秒数を Max-Age として含める",
          basis: [byDecision(dec.requestCookieLifetime)],
        },
        arm("req", (req) =>
        ifElse(
          constraint(
            {
              id: "session/response/request-cookie-pending",
              title: "リクエストの Cookie の値は、開始したリクエストが操作待ちのときだけ返す",
              basis: [byDecision(dec.requestCookie)],
            },
            matchSum(req.get("state"), { Pending: () => bool(true), Issued: () => bool(false), Failed: () => bool(false) }),
          )
            .and(
              constraint(
                {
                  id: "session/response/request-cookie-match",
                  title: "リクエストの Cookie の値は、そのダイジェストがリクエストに記録した値と一致するときだけ返す",
                  basis: [byDecision(dec.requestCookie)],
                },
                originMatches.call(some(requestBindingOf.call(secret)), req),
              ),
            ),
          some(RequestCookie.make({ secret, maxAge: req.get("expiresAt").sub(now) })),
          none(RequestCookie),
        ))),
      None: because(
        { id: "session/response/no-request-cookie-without-request", title: "リクエストが無ければ、リクエストの Cookie の値を返さない", basis: [byDecision(dec.requestCookie)] },
        () => none(RequestCookie),
      ),
    }),
);

export const startResponse = fn8(
  spec(
    "startResponse",
    "認可リクエストの開始の応答を決める。requests には、この開始のリクエストと、requestCookies の識別子に対応するリクエストの記録を渡す。secret には、この開始のために作ったリクエストの Cookie の値を渡し、開始を呼び直すときは同じ値を渡す。requestCookies には、ブラウザが送ったリクエストの Cookie を、Cookie の名前から作った識別子と、値から作ったダイジェストの組で渡す。値を読み取れない Cookie には None を渡す。requestCookie が Some のときだけ、組み込むアプリケーションは、secret を Cookie の値とし、maxAge を Cookie の Max-Age とする。組み込むアプリケーションは、removedCookies の識別子に対応する Cookie を、ブラウザから削除する。名前から識別子を作れないリクエストの Cookie は、渡さずに削除する",
  ),
  param("requests", mapOf(RequestId, AuthRequest)),
  param("rid", RequestId),
  param("secret", RequestSecret),
  param("requestCookies", mapOf(RequestId, optionOf(RequestBindingId))),
  param("context", Context),
  param("now", intT),
  param("issued", optionOf(AuthorizationCode)),
  param("refusal", optionOf(Refusal)),
  StartResponse,
  (requests, rid, secret, requestCookies, context, now, issued, refusal) =>
    letIn("request", recordedRequest.call(requests, rid), (request) =>
    letIn("requestCookie", requestCookieOf.call(availableRequest.call(request, now), secret, now), (requestCookie) =>
      StartResponse.make({
        page: authorizationResponse.call(AuthorizationResponseInput.make({
          request,
          presented: some(requestBindingOf.call(secret)),
          context,
          now,
          issued,
          refusal,
        })),
        requestCookie,
        removedCookies: removedRequestCookies.call(requests, requestCookies, rid, now, requestCookie),
      }))),
);

export const loginCookieOf = fn5(
  spec("loginCookieOf", "ログインと新規登録の応答に含める、ログイン状態の Cookie の値を決める。リクエストの Cookie の値が一致し、新しい値のログイン状態に対象のアカウントがあれば、操作を適用しなかった呼び直しでも値を返す"),
  param("request", optionOf(AuthRequest)),
  param("presented", optionOf(RequestBindingId)),
  param("renewedSession", mapOf(AccountId, intT)),
  param("account", AccountId),
  param("secret", BrowserSecret),
  optionOf(BrowserSecret),
  (request, presented, renewedSession, account, secret) =>
    matchOption(request, {
      Some: arm("req", (req) =>
        ifElse(
          constraint(
            {
              id: "session/response/login-cookie-request",
              title: "ログイン状態の Cookie の値は、リクエストの Cookie の値が一致する呼び出しにだけ返す",
              basis: [byDecision(dec.loginCookieResponse)],
            },
            originMatches.call(presented, req),
          )
            .and(
              constraint(
                {
                  id: "session/response/login-cookie-signed-in",
                  title: "ログイン状態の Cookie の値は、その値のログイン状態に対象のアカウントがあるときだけ返す",
                  basis: [byDecision(dec.loginCookieResponse)],
                },
                renewedSession.has(account),
              ),
            ),
          some(secret),
          none(BrowserSecret),
        )),
      None: because(
        { id: "session/response/no-login-cookie-without-request", title: "リクエストが無ければ、ログイン状態の Cookie の値を返さない", basis: [byDecision(dec.loginCookieResponse)] },
        () => none(BrowserSecret),
      ),
    }),
);

export const signInResponse = fn8(
  spec(
    "signInResponse",
    "ログインと新規登録の応答を決める。context には今の Cookie のログイン状態を渡し、secret には、この操作のために作ったログイン状態の Cookie の値を渡す。呼び直すときは同じ値を渡す。renewedSession には、その値のログイン状態を渡す。loginCookie が Some のときだけ、組み込むアプリケーションはその値を Cookie に保存させる。このとき画面は、新しい値のログイン状態で決める",
  ),
  param("request", optionOf(AuthRequest)),
  param("presented", optionOf(RequestBindingId)),
  param("context", Context),
  param("renewedSession", mapOf(AccountId, intT)),
  param("account", AccountId),
  param("secret", BrowserSecret),
  param("now", intT),
  param("refusal", optionOf(Refusal)),
  SignInResponse,
  (request, presented, context, renewedSession, account, secret, now, refusal) =>
    letIn("loginCookie", loginCookieOf.call(availableRequest.call(request, now), presented, renewedSession, account, secret), (loginCookie) =>
      SignInResponse.make({
        page: authorizationResponse.call(AuthorizationResponseInput.make({
          request,
          presented,
          context: matchOption(loginCookie, {
            Some: () => context.with({ session: renewedSession }),
            None: () => context,
          }, {
            id: "session/response/login-cookie-screen",
            title: "ログイン状態の Cookie の値を返すときは、新しい値のログイン状態で画面を決め、返さないときは、今の値のログイン状態で決める",
            basis: [byDecision(dec.loginCookieResponse)],
          }),
          now,
          issued: none(AuthorizationCode),
          refusal,
        })),
        loginCookie,
      })),
);

export const responseFns = [loginTargetOf, interactionScreen, failureResponse, availableRequest, registrationWithdrawn, authorizationResponse, requestCookieOf, ...requestCookieLimitFns, startResponse, loginCookieOf, signInResponse] as const;
export const responsePublicFns = [authorizationResponse] as const;
