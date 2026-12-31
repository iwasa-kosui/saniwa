import { assign, attackerAction, bind, generated, guard, pick, setLit, steps } from "../../src/dsl/core.ts";
import { clientAuthenticated } from "./client-auth.ts";
import { codeIdOf, tokenIdOf } from "./confidential-values.ts";
import { isUsed } from "./rules.ts";
import { AccessToken, AuthorizationCode, ClientLogin, ExchangeInput, Replay, TokenId } from "./types.ts";
import {
  attackerCredentials, attackerGrants, attackerVerifiers, challengeOf, clientCandidates, clientLogins, codes, codeValues, credentialChoices, exchanged, knownCodes, knownTokens, replayed, requests, submissions, tokens, tokenValues,
  uriChoices, verifierChoices,
} from "./world.ts";

export const leakResponseAction = attackerAction(
  "leakResponseAction",
  "攻撃者が認可応答を読み、認可コードを知る。自分のブラウザへの応答と、漏れた応答を含む",
  pick("authorizationCode", codeValues, (authorizationCode) =>
    steps(
      guard(codes.has(codeIdOf.call(authorizationCode))),
      guard(knownCodes.contains(authorizationCode).not()),
      assign(knownCodes, knownCodes.union(setLit(AuthorizationCode, authorizationCode))),
    )),
);

export const leakTokenAction = attackerAction(
  "leakTokenAction",
  "攻撃者が、発行されたアクセストークンを入手する",
  pick("accessToken", tokenValues, (accessToken) =>
    steps(
      guard(tokens.has(tokenIdOf.call(accessToken))),
      guard(knownTokens.contains(accessToken).not()),
      assign(knownTokens, knownTokens.union(setLit(AccessToken, accessToken))),
    )),
);

export const attackerExchangeAction = attackerAction(
  "attackerExchangeAction",
  "攻撃者が、知っている認可コードを、自分の code_verifier と自分の認証情報で交換する",
  pick("authorizationCode", knownCodes, (authorizationCode) =>
  pick("client", clientCandidates, (client) =>
  pick("credentials", attackerCredentials, (credentials) =>
  pick("uri", uriChoices, (uri) =>
  pick("verifier", attackerVerifiers, (verifier) =>
  generated("accessToken", tokenValues, (accessToken) =>
  bind("codeId", codeIdOf.call(authorizationCode), (codeId) =>
  bind("input", ExchangeInput.make({ client, credentials, redirectUri: uri, verifier }), (input) =>
    exchanged(codeId, input, accessToken, (tokenId) => [
      assign(knownTokens, knownTokens.union(setLit(AccessToken, accessToken))),
      assign(attackerGrants, attackerGrants.union(setLit(TokenId, tokenId))),
    ]),
  )))))))),
);

export const injectCodeAction = attackerAction(
  "injectCodeAction",
  "攻撃者が、知っている認可コードを、クライアントが応答を待つセッションに送り込む。クライアントは、自分の認証情報と、そのセッションの code_verifier で交換する。自分のセッションへの注入と、被害者のセッションへの注入を含む",
  pick("authorizationCode", knownCodes, (authorizationCode) =>
  pick("session", requests.keys(), (session) =>
  pick("credentials", credentialChoices, (credentials) =>
  pick("verifier", verifierChoices, (verifier) =>
  generated("accessToken", tokenValues, (accessToken) =>
  bind("codeId", codeIdOf.call(authorizationCode), (codeId) =>
  bind("waiting", submissions.at(session), (waiting) =>
  bind("input", ExchangeInput.make({ client: waiting.get("client"), credentials, redirectUri: waiting.get("redirectUri"), verifier }), (input) =>
    exchanged(
      codeId,
      input,
      accessToken,
      () => [assign(clientLogins, clientLogins.union(setLit(ClientLogin, ClientLogin.make({ session, code: codeId, account: codes.at(codeId).get("account") }))))],
      [guard(clientAuthenticated.call(waiting.get("client"), credentials)), guard(challengeOf(verifier).eq(waiting.get("codeChallenge")))],
    ),
  )))))))),
);

export const presentForeignCodeAction = attackerAction(
  "presentForeignCodeAction",
  "攻撃者が、発行先と異なるクライアントとして認証し、使用済みの認可コードを提示する。提示した事実だけを記録する",
  pick("codeId", codes.keys(), (codeId) =>
  pick("client", clientCandidates, (client) =>
  pick("credentials", credentialChoices, (credentials) =>
  bind("code", codes.at(codeId), (code) =>
    steps(
      guard(isUsed.call(code)),
      guard(clientAuthenticated.call(client, credentials)),
      guard(client.neq(code.get("client"))),
      assign(replayed, replayed.union(setLit(Replay, Replay.make({ code: codeId, client })))),
    ))))),
);

export const attackerActions = [leakResponseAction, leakTokenAction, attackerExchangeAction, injectCodeAction, presentForeignCodeAction] as const;
