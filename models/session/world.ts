import {
  arm,
  assign,
  bind,
  bool,
  boolT,
  choice,
  guard,
  ifElse,
  initial,
  int,
  intT,
  mapLit,
  mapOf,
  none,
  optionOf,
  pick,
  setLit,
  setOf,
  some,
  stateVar,
  steps,
  stepMatchOption,
  stepMatchResult,
  stepMatchSum,
  action,
} from "../../src/dsl/core.ts";
import type { ActionStep } from "../../src/ir/ir.ts";
import { promptTable, redirectRepresentatives, verifierRepresentatives } from "./abstractions.ts";
import { authenticateClient, identityClient, presentationTable } from "./client-auth.ts";
import {
  authenticatedOf,
  cancelRequest,
  completeRequest,
  exchangeCode,
  eventsOf,
  grantOf,
  giveConsent,
  isUsed,
  issuanceOf,
  loginAccount,
  logoutAccount,
  registerAccount,
  rejectionOf,
  revokeTokensOf,
  s256Challenge,
  selectAccount,
  startRequest,
} from "./rules.ts";
import {
  AccountId,
  Advance,
  Code as CodeType,
  AuthRequest,
  Authentication,
  BrowserId,
  Cancellation,
  ClientId,
  CodeId,
  ChallengeMethodParam,
  CodeChallenge,
  CodeVerifier,
  Consent,
  Context,
  Duration,
  Event,
  ExchangeInput,
  Grant,
  Issuance,
  Presentation,
  PromptParam,
  RedirectUri,
  Rejection,
  RequestId,
  StartParams,
  Token,
  TokenId,
} from "./types.ts";

export const accountIds = choice("accountIds", setOf(AccountId), setLit(AccountId, AccountId.lit("a1"), AccountId.lit("a2")));
export const browserIds = choice("browserIds", setOf(BrowserId), setLit(BrowserId, BrowserId.lit("b1"), BrowserId.lit("b2")));
export const clientCandidates = choice(
  "clientCandidates",
  setOf(ClientId),
  setLit(ClientId, ClientId.lit("c1"), ClientId.lit("c2"), ClientId.lit("cx"), ClientId.lit("c3"), ClientId.lit("c4")),
);
export const requestIds = choice("requestIds", setOf(RequestId), setLit(RequestId, RequestId.lit("q1"), RequestId.lit("q2")));
export const codeIds = choice("codeIds", setOf(CodeId), setLit(CodeId, CodeId.lit("k1"), CodeId.lit("k2")));
export const tokenIds = choice(
  "tokenIds",
  setOf(TokenId),
  setLit(TokenId, TokenId.lit("t1"), TokenId.lit("t2"), TokenId.lit("t3")),
);
export const maxTime = choice("maxTime", intT, int(3));
export const maxAgeChoices = choice(
  "maxAgeChoices",
  setOf(optionOf(Duration)),
  setLit(optionOf(Duration), none(Duration), some(Duration.seconds(0)), some(Duration.seconds(1))),
);
export const uriChoices = choice(
  "uriChoices",
  setOf(RedirectUri),
  setLit(RedirectUri, ...redirectRepresentatives.map(([, value]) => RedirectUri.lit(value))),
);
export const promptChoices = choice(
  "promptChoices",
  setOf(PromptParam),
  setLit(PromptParam, ...promptTable.map(([, value]) => PromptParam.lit(value))),
);
export const verifierChoices = choice(
  "verifierChoices",
  setOf(CodeVerifier),
  setLit(CodeVerifier, ...verifierRepresentatives.map(([, value]) => CodeVerifier.lit(value))),
);
export const confidentialPkceRequired = choice("confidentialPkceRequired", boolT, bool(true));
export const challengeProvidedChoices = choice(
  "challengeProvidedChoices",
  setOf(boolT),
  setLit(boolT, bool(true), bool(false)),
);
export const challengeMethodChoices = choice(
  "challengeMethodChoices",
  setOf(optionOf(ChallengeMethodParam)),
  setLit(
    optionOf(ChallengeMethodParam),
    some(ChallengeMethodParam.lit("S256")),
    some(ChallengeMethodParam.lit("plain")),
    some(ChallengeMethodParam.lit("S512")),
    none(ChallengeMethodParam),
  ),
);
export const verifierGivenChoices = choice("verifierGivenChoices", setOf(boolT), setLit(boolT, bool(true), bool(false)));
export const presentationChoices = choice(
  "presentationChoices",
  setOf(Presentation),
  setLit(Presentation, ...presentationTable.map(([, value]) => value)),
);
export const scenarioChoices = choice(
  "scenarioChoices",
  setOf(intT),
  setLit(intT, int(0), int(1), int(2), int(3), int(4), int(5)),
);
export const hintChoices = choice(
  "hintChoices",
  setOf(optionOf(AccountId)),
  setLit(optionOf(AccountId), none(AccountId), some(AccountId.lit("a1")), some(AccountId.lit("a2"))),
);

export const accounts = stateVar("accounts", setOf(AccountId));
export const sessions = stateVar("sessions", mapOf(BrowserId, mapOf(AccountId, intT)));
export const consents = stateVar("consents", setOf(Consent));
export const requests = stateVar("requests", mapOf(RequestId, AuthRequest));
export const codes = stateVar("codes", mapOf(CodeId, CodeType));
export const tokens = stateVar("tokens", mapOf(TokenId, Token));
export const clock = stateVar("clock", intT);
export const events = stateVar("events", setOf(Event));
export const cancellations = stateVar("cancellations", setOf(Cancellation));
export const issuances = stateVar("issuances", setOf(Issuance));
export const grants = stateVar("grants", setOf(Grant));
export const replayed = stateVar("replayed", setOf(CodeId));
export const lastRejection = stateVar("lastRejection", optionOf(Rejection));

export const stateVars = [
  accounts, sessions, consents, requests, codes, tokens, clock, events, cancellations, issuances, grants, replayed, lastRejection,
] as const;

const a1 = AccountId.lit("a1");
const a2 = AccountId.lit("a2");
const c1 = ClientId.lit("c1");
const emptySession = mapLit(AccountId, intT, []);

export const initialization = pick("scenario", scenarioChoices, (scenario) =>
  steps(
    initial(accounts, ifElse(scenario.ge(int(2)), setLit(AccountId, a1, a2), setLit(AccountId, a1))),
    initial(
      sessions,
      browserIds.mapBy("browser", (browser) =>
        ifElse(
          browser.eq(BrowserId.lit("b1")).and(scenario.ge(int(1))),
          ifElse(
            scenario.eq(int(2)),
            mapLit(AccountId, intT, [[a1, int(0)], [a2, int(0)]]),
            mapLit(AccountId, intT, [[a1, int(0)]]),
          ),
          emptySession,
        )),
    ),
    initial(
      consents,
      ifElse(
        scenario.eq(int(1)),
        setLit(Consent, Consent.make({ account: a1, client: c1 })),
        ifElse(
          scenario.eq(int(2)),
          setLit(Consent, Consent.make({ account: a1, client: c1 }), Consent.make({ account: a2, client: c1 })),
          ifElse(
            scenario.eq(int(4)),
            setLit(
              Consent,
              Consent.make({ account: a1, client: c1 }),
              Consent.make({ account: a1, client: ClientId.lit("c3") }),
              Consent.make({ account: a1, client: ClientId.lit("c4") }),
            ),
            ifElse(
              scenario.eq(int(5)),
              setLit(
                Consent,
                Consent.make({ account: a1, client: c1 }),
                Consent.make({ account: a1, client: ClientId.lit("c2") }),
                Consent.make({ account: a1, client: ClientId.lit("c4") }),
              ),
              setLit(Consent),
            ),
          ),
        ),
      ),
    ),
    initial(requests, mapLit(RequestId, AuthRequest, [])),
    initial(codes, mapLit(CodeId, CodeType, [])),
    initial(tokens, mapLit(TokenId, Token, [])),
    initial(clock, int(0)),
    initial(events, setLit(Event)),
    initial(cancellations, setLit(Cancellation)),
    initial(issuances, setLit(Issuance)),
    initial(grants, setLit(Grant)),
    initial(replayed, setLit(CodeId)),
    initial(lastRejection, none(Rejection)),
  ));

type AuthRequestX = ReturnType<typeof AuthRequest.make>;
type AdvanceX = ReturnType<typeof Advance.make>;
type BrowserX = ReturnType<typeof BrowserId.lit>;
type RequestIdX = ReturnType<typeof RequestId.lit>;

const contextOf = (req: AuthRequestX) =>
  Context.make({ accounts, session: sessions.at(req.get("browser")), consents });

const applyAdvance = (rid: RequestIdX, req: AuthRequestX, adv: AdvanceX, actor: BrowserX): readonly ActionStep[] => [
  assign(requests, requests.put(rid, adv.get("request"))),
  assign(sessions, sessions.put(req.get("browser"), adv.get("context").get("session"))),
  assign(consents, adv.get("context").get("consents")),
  assign(accounts, adv.get("context").get("accounts")),
  assign(events, events.union(eventsOf.call(rid, actor, req, adv.get("request"), sessions.at(req.get("browser")), clock))),
];

const refuse = (): readonly ActionStep[] => [guard(bool(false))];

export const tick = action("tick", "時刻が1進む", steps(guard(clock.lt(maxTime)), assign(clock, clock.add(int(1)))));

export const startRequestAction = action(
  "startRequestAction",
  "利用者のブラウザが認可リクエストを開始する。不正な client_id、redirect_uri、prompt を含む",
  pick("rid", requestIds.exclude(requests.keys()), (rid) =>
  pick("browser", browserIds, (browser) =>
  pick("client", clientCandidates, (client) =>
  pick("uri", uriChoices, (uri) =>
  pick("raw", promptChoices, (raw) =>
  pick("maxAge", maxAgeChoices, (maxAge) =>
  pick("hint", hintChoices, (hint) =>
  pick("verifier", verifierChoices, (verifier) =>
  pick("challengeProvided", challengeProvidedChoices, (challengeProvided) =>
  pick("challengeMethod", challengeMethodChoices, (challengeMethod) =>
  bind("challenge", s256Challenge.call(verifier), (challenge) =>
  pick("codeId", codeIds, (codeId) =>
  bind("ctx", Context.make({ accounts, session: sessions.at(browser), consents }), (ctx) =>
  bind(
    "started",
    startRequest.call(
      StartParams.make({
        browser,
        client,
        redirectUri: uri,
        prompt: raw,
        maxAge,
        idTokenHint: hint,
        codeChallenge: ifElse(challengeProvided, some(challenge), none(CodeChallenge)),
        codeChallengeMethod: challengeMethod,
      }),
      ctx,
      clock,
      codeId,
      confidentialPkceRequired,
    ),
    (started) =>
      steps(
        assign(requests, requests.put(rid, started.get("request"))),
        stepMatchOption(started.get("code"), {
          Some: arm("code", (code) => [
            guard(codes.has(codeId).not()),
            assign(codes, codes.put(codeId, code)),
            assign(issuances, issuances.union(setLit(Issuance, issuanceOf.call(rid, code, codeId, ctx.get("session"), clock, none(Authentication))))),
          ]),
          None: () => [],
        }),
      ),
  )))))))))))))),
);

export const selectAccountAction = action(
  "selectAccountAction",
  "ブラウザがログイン済みのアカウントを選択する。開始元と異なるブラウザの操作を含む",
  pick("rid", requests.keys(), (rid) =>
  pick("actor", browserIds, (actor) =>
  pick("account", accountIds, (account) =>
  bind("req", requests.at(rid), (req) =>
  bind("ctx", contextOf(req), (ctx) =>
    steps(
      stepMatchResult(selectAccount.call(req, actor, account, ctx, clock), {
        Ok: arm("advance", (adv) => applyAdvance(rid, req, adv, actor)),
        Err: refuse,
      }),
    )))))),
);

export const loginAction = action(
  "loginAction",
  "ブラウザがリクエスト内で認証する",
  pick("rid", requests.keys(), (rid) =>
  pick("actor", browserIds, (actor) =>
  pick("account", accountIds, (account) =>
  bind("req", requests.at(rid), (req) =>
  bind("ctx", contextOf(req), (ctx) =>
    steps(
      stepMatchResult(loginAccount.call(req, actor, account, ctx, clock), {
        Ok: arm("advance", (adv) => applyAdvance(rid, req, adv, actor)),
        Err: refuse,
      }),
    )))))),
);

export const consentAction = action(
  "consentAction",
  "ブラウザがリクエスト内で同意する",
  pick("rid", requests.keys(), (rid) =>
  pick("actor", browserIds, (actor) =>
  bind("req", requests.at(rid), (req) =>
  bind("ctx", contextOf(req), (ctx) =>
    steps(
      stepMatchResult(giveConsent.call(req, actor, ctx, clock), {
        Ok: arm("advance", (adv) => applyAdvance(rid, req, adv, actor)),
        Err: refuse,
      }),
    ))))),
);

export const registerAction = action(
  "registerAction",
  "ブラウザがアカウントを新規登録する",
  pick("rid", requests.keys(), (rid) =>
  pick("actor", browserIds, (actor) =>
  pick("account", accountIds, (account) =>
  bind("req", requests.at(rid), (req) =>
  bind("ctx", contextOf(req), (ctx) =>
    steps(
      stepMatchResult(registerAccount.call(req, actor, account, ctx, clock), {
        Ok: arm("advance", (adv) => applyAdvance(rid, req, adv, actor)),
        Err: refuse,
      }),
    )))))),
);

export const cancelAction = action(
  "cancelAction",
  "ブラウザが操作を取り消す",
  pick("rid", requests.keys(), (rid) =>
  pick("actor", browserIds, (actor) =>
  bind("req", requests.at(rid), (req) =>
    steps(
      stepMatchResult(cancelRequest.call(req, actor), {
        Ok: arm("cancelled", (next) => [
          assign(requests, requests.put(rid, next)),
          assign(cancellations, cancellations.union(setLit(Cancellation, Cancellation.make({ request: rid, browser: actor })))),
        ]),
        Err: refuse,
      }),
    )))),
);

export const completeAction = action(
  "completeAction",
  "必要な操作が済んだリクエストにコードの発行を完了する",
  pick("rid", requests.keys(), (rid) =>
  pick("codeId", codeIds, (codeId) =>
  bind("req", requests.at(rid), (req) =>
  bind("ctx", contextOf(req), (ctx) =>
    steps(
      stepMatchResult(completeRequest.call(req, ctx, clock, codeId), {
        Ok: arm("completed", (done) => [
          stepMatchOption(done.get("code"), {
            Some: arm("code", (code) => [
              guard(codes.has(codeId).not()),
              assign(requests, requests.put(rid, done.get("request"))),
              assign(codes, codes.put(codeId, code)),
              assign(
                issuances,
                issuances.union(setLit(Issuance, issuanceOf.call(rid, code, codeId, ctx.get("session"), clock, authenticatedOf.call(req.get("state"))))),
              ),
            ]),
            None: refuse,
          }),
        ]),
        Err: refuse,
      }),
    ))))),
);

export const logoutAction = action(
  "logoutAction",
  "ブラウザのアカウントがログアウトする。操作の途中を含む",
  pick("browser", browserIds, (browser) =>
  pick("account", accountIds, (account) =>
    steps(
      guard(sessions.at(browser).has(account)),
      assign(sessions, sessions.put(browser, logoutAccount.call(sessions.at(browser), account))),
    ))),
);

export const exchangeAction = action(
  "exchangeAction",
  "クライアントがクライアント認証を提示してコードを交換する。認証の失敗、束縛した値と一致しない値、使用済みコードの再提示、code_verifier の欠落を含む",
  pick("codeId", codes.keys(), (codeId) =>
  pick("client", clientCandidates, (client) =>
  pick("uri", uriChoices, (uri) =>
  pick("verifier", verifierChoices, (verifier) =>
  pick("verifierGiven", verifierGivenChoices, (verifierGiven) =>
  pick("presentation", presentationChoices, (presentation) =>
  pick("tokenId", tokenIds, (tokenId) =>
  bind("code", codes.at(codeId), (code) =>
  bind(
    "input",
    ExchangeInput.make({ redirectUri: uri, verifier: ifElse(verifierGiven, some(verifier), none(CodeVerifier)) }),
    (input) =>
      steps(
        stepMatchResult(authenticateClient.call(client, presentation), {
          Err: () => [assign(lastRejection, some(rejectionOf.call(codeId, client, code)))],
          Ok: arm("identity", (identity) => [
            assign(replayed, ifElse(isUsed.call(code), replayed.union(setLit(CodeId, codeId)), replayed)),
            stepMatchResult(exchangeCode.call(code, input, identity, clock, tokenId, codeId), {
              Ok: arm("granted", (granted) => [
                guard(tokens.has(tokenId).not()),
                assign(codes, codes.put(codeId, granted.get("code"))),
                assign(tokens, tokens.put(tokenId, granted.get("token"))),
                assign(grants, grants.union(setLit(Grant, grantOf.call(codeId, input, identityClient.call(identity), presentation, tokenId, clock)))),
              ]),
              Err: arm("failure", (failure) => [
                stepMatchSum(failure, {
                  InvalidGrant: refuse,
                  CodeReplayed: () => [assign(tokens, revokeTokensOf.call(tokens, codeId))],
                }),
              ]),
            }),
          ]),
        }),
      )))))))))),
);

export const actions = [
  tick,
  startRequestAction,
  selectAccountAction,
  loginAction,
  consentAction,
  registerAction,
  cancelAction,
  completeAction,
  logoutAction,
  exchangeAction,
] as const;

export const consts = [
  accountIds, browserIds, clientCandidates, requestIds, codeIds, tokenIds, maxTime, maxAgeChoices, hintChoices,
  uriChoices, promptChoices, verifierChoices, scenarioChoices,
  confidentialPkceRequired, challengeProvidedChoices, challengeMethodChoices, verifierGivenChoices, presentationChoices,
] as const;
