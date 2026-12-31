import {
  applies, arm, because, byDecision, constraint, fn1, fn2, fn3, fn4, ifElse, matchEnum, matchOption, matchSum, optionOf, setOf,
} from "../../src/dsl/core.ts";
import type { FnSpec, P, T } from "../../src/dsl/core.ts";
import { codeIdOf } from "./confidential-values.ts";
import * as dec from "./decisions.ts";
import { errorCodeOf, errorPage, pageReasonOf, redirectOf } from "./http.ts";
import * as rq from "./requirements.ts";
import { candidates, nextOperation, originMatches, selectableAccounts, soleCandidate } from "./rules.ts";
import {
  AccountId, AuthorizationResponse, AuthorizationResponseInput, AuthorizationResult, AuthRequest, ConsentScreen, Context, Failure,
  InteractionPage, LoginTarget, Operation, PageReason, PendingState, Screen,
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
          title: "宛先を検証した後の失敗は、エラーをリダイレクトで返す",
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

export const authorizationResponse = fn1(
  spec(
    "authorizationResponse",
    "認可リクエストの状態と、操作したブラウザから、ブラウザに返す応答を決める。request には、識別子に対応するリクエストが無ければ None を渡す。issued には、この操作で発行した認可コードを渡し、refusal には、この操作を拒否した理由を渡す",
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
                  client: req.get("client"),
                  screen: interactionScreen.call(needed, req, pending, input.get("context")),
                  refusal: input.get("refusal"),
                }),
              )),
            Ready: () => AuthorizationResponse.of("Complete"),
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
    return matchOption(input.get("request"), {
      Some: arm("req", (req) =>
        ifElse(
          constraint(
            {
              id: "session/response/same-browser",
              title: "リクエストの状態に応じた応答は、開始元のブラウザにだけ返し、ほかのブラウザには固定の画面を返す",
              basis: [byDecision(dec.sameBrowser), byDecision(dec.fixedScreenForOtherBrowser)],
            },
            originMatches.call(input.get("actor"), req),
          ),
          responseFor(req),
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

export const responseFns = [loginTargetOf, interactionScreen, failureResponse, authorizationResponse] as const;
export const responsePublicFns = [authorizationResponse] as const;
