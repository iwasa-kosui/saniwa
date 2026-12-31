import { applies, arm, bool, boolT, byDecision, constraint, fn2, ifElse, matchSum, partial, stricter } from "../../src/dsl/core.ts";
import type { FnSpec, P, T } from "../../src/dsl/core.ts";
import * as dec from "./decisions.ts";
import { registeredClients } from "./redirect-uri.ts";
import * as rq from "./requirements.ts";
import { secretDigestOf } from "./confidential-values.ts";
import { ClientAuthentication, ClientCredentials, ClientId, OpSettings, PkceRequirement } from "./types.ts";

const param = <A>(name: string, t: T<A>): P<A> => [name, t];
const spec = (name: string, summary: string): FnSpec => ({ name, summary });

const failureOnly = "認証に失敗したことの判定だけを扱う。invalid_client を返すのは exchangeCode である。";
const basicOnly = "client_secret_basic を登録したクライアントだけを扱う。";
const postOnly = "client_secret_post を登録したクライアントだけを扱う。";

export const credentialsMatch = fn2(
  spec("credentialsMatch", "提示された認証情報が、登録した認証の方法と client_secret に一致するか判定する"),
  param("registered", ClientAuthentication),
  param("presented", ClientCredentials),
  boolT,
  (registered, presented) =>
    matchSum(registered, {
      NoAuthentication: () =>
        constraint(
          {
            id: "session/client-auth/public",
            title: "公開クライアントは、認証情報を付けない場合だけ受け付ける",
            basis: [
              stricter(rq.rfcPublicAuthNotRelied, "公開クライアントには認証の方法を設けず、提示された認証情報を識別の根拠にもしない。"),
              byDecision(dec.clientTypeFromAuthentication),
              byDecision(dec.publicWithoutCredentials),
            ],
          },
          presented.eq(ClientCredentials.of("NoCredentials")),
        ),
      SecretBasic: arm("basicDigest", (digest) =>
        constraint(
          {
            id: "session/client-auth/basic",
            title: "client_secret_basic のクライアントは、HTTP Basic で送った client_secret が一致する場合だけ受け付ける",
            basis: [
              applies(rq.rfcBasicSupported),
              partial(rq.rfcExchangeAuthenticateClient, basicOnly),
              partial(rq.coreTokenValidationClientAuth, basicOnly),
              partial(rq.coreTokenRequestClientAuth, basicOnly),
              partial(rq.rfcInvalidClient, failureOnly),
              byDecision(dec.registeredMethodOnly),
              byDecision(dec.secretEquality),
            ],
          },
          matchSum(presented, {
            NoCredentials: () => bool(false),
            BasicCredentials: arm("basic", (value) => secretDigestOf.call(value).eq(digest)),
            PostCredentials: () => bool(false),
          }),
        )),
      SecretPost: arm("postDigest", (digest) =>
        constraint(
          {
            id: "session/client-auth/post",
            title: "client_secret_post のクライアントは、リクエスト本文で送った client_secret が一致する場合だけ受け付ける",
            basis: [
              applies(rq.rfcBodyCredentials),
              partial(rq.rfcExchangeAuthenticateClient, postOnly),
              partial(rq.coreTokenValidationClientAuth, postOnly),
              partial(rq.coreTokenRequestClientAuth, postOnly),
              partial(rq.rfcInvalidClient, failureOnly),
              byDecision(dec.registeredMethodOnly),
              byDecision(dec.secretEquality),
            ],
          },
          matchSum(presented, {
            NoCredentials: () => bool(false),
            BasicCredentials: () => bool(false),
            PostCredentials: arm("post", (value) => secretDigestOf.call(value).eq(digest)),
          }),
        )),
    }),
);

export const clientAuthenticated = fn2(
  spec("clientAuthenticated", "トークンエンドポイントのクライアントが登録済みで、認証情報が登録内容に一致するか判定する"),
  param("client", ClientId),
  param("credentials", ClientCredentials),
  boolT,
  (client, credentials) =>
    ifElse(
      constraint(
        {
          id: "session/client-auth/known-client",
          title: "登録済みでないクライアントは、認証に失敗とする",
          basis: [partial(rq.rfcInvalidClient, failureOnly)],
        },
        registeredClients.keys().contains(client),
      ),
      credentialsMatch.call(registeredClients.at(client).get("authentication"), credentials),
      bool(false),
    ),
);

export const pkceRequired = fn2(
  spec("pkceRequired", "OP の設定とクライアントの種別から、認可リクエストに code_challenge を必須とするか判定する"),
  param("settings", OpSettings),
  param("authentication", ClientAuthentication),
  boolT,
  (settings, authentication) =>
    constraint(
      {
        id: "session/pkce/public-required",
        title: "公開クライアントには、設定によらず PKCE を必須とする",
        basis: [
          partial(rq.rfc9700PublicPkce, "クライアントの義務を、OP が code_challenge の無いリクエストを拒否することで強制する。"),
          byDecision(dec.clientTypeFromAuthentication),
          byDecision(dec.pkceSetting),
        ],
      },
      authentication.eq(ClientAuthentication.of("NoAuthentication")),
    ).or(
      constraint(
        {
          id: "session/pkce/all-required",
          title: "設定がすべてのクライアントを対象とするなら、機密クライアントにも PKCE を必須とする",
          basis: [
            stricter(rq.rfc9700ConfidentialPkce, "RECOMMENDED を、設定で選んだときに必須とする。"),
            byDecision(dec.pkceSetting),
            byDecision(dec.pkceByDefault),
          ],
        },
        settings.get("pkce").eq(PkceRequirement.of("AllClients")),
      ),
    ),
);

export const clientAuthFns = [credentialsMatch, clientAuthenticated, pkceRequired] as const;
