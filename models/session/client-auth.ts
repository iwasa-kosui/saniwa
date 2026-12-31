import {
  applies,
  arm,
  because,
  boolT,
  byContract,
  byDecision,
  constraint,
  err,
  extern2,
  extern4,
  fn1,
  fn2,
  ifElse,
  intT,
  matchEnum,
  matchSum,
  ok,
  partial,
  resultOf,
  stricter,
} from "../../src/dsl/core.ts";
import type { FnSpec, P, T } from "../../src/dsl/core.ts";
import * as dec from "./decisions.ts";
import { effectiveAuthMethod, registeredClients } from "./redirect-uri.ts";
import * as rq from "./requirements.ts";
import {
  AuthenticatedClient,
  ClientAssertion,
  ClientAuthError,
  ClientAuthMethod,
  ClientId,
  ClientIdentity,
  ClientType,
  CredentialCheck,
  Presentation,
  Presented,
  PresentedMethod,
  PresentedSecret,
} from "./types.ts";

const param = <A>(name: string, t: T<A>): P<A> => [name, t];
const spec = (name: string, summary: string): FnSpec => ({ name, summary });

export const secretVectors = "tests/vectors/client-credential-verification.json";
export const assertionVectors = "tests/vectors/client-assertion-verification.json";

export const verifyClientSecret = extern2(
  {
    name: "verifyClientSecret",
    summary:
      "提示された client_secret が、クライアントの登録済みの秘密と一致するか照合する。client_secret_basic と client_secret_post の認証で使う",
    runtime: "plugin.credential.secret",
    constraint: {
      id: "session/client-auth/verify-secret",
      title: "提示された client_secret を、登録済みの秘密と、比較の時間から値を推測されない方法で照合する",
      basis: [
        byContract(
          rq.coreClientAuthBasic,
          ["secret-match"],
          "client_secret_basic の認証のうち、client_secret の照合だけを外部関数が担う。Authorization ヘッダーの組み立てと分解は、外部関数の外にある。",
        ),
        byContract(
          rq.coreClientAuthPost,
          ["secret-match"],
          "client_secret_post の認証のうち、client_secret の照合だけを外部関数が担う。リクエストボディの分解は、外部関数の外にある。",
        ),
        byDecision(dec.constantTimeSecretComparison),
      ],
    },
    contract: {
      vectors: secretVectors,
      clauses: [
        {
          id: "secret-match",
          text: "提示された秘密がクライアントの登録済みの秘密とすべてのバイトで等しいときだけ Verified を返し、それ以外は Rejected を返す。登録の無い client は、提示された秘密にかかわらず Rejected を返す。返す値は Verified と Rejected の2つだけで、失敗の理由は返さない。",
        },
        {
          id: "secret-empty",
          text: "空の秘密は、登録済みの秘密が空であっても Verified を返さない。登録済みの秘密を持たない client に空の秘密が提示されたときも、Rejected を返す。",
        },
        {
          id: "secret-constant-time",
          text: "秘密の比較は、比較にかかる時間から登録済みの秘密を推測できない方法 (定数時間の比較) で行う。異なるバイトの位置で比較を打ち切らない。長さの異なる値の比較にも同じ方法を使い、長さの違いだけで早く Rejected を返さない。この条項の時間の性質は、テストベクターでは検査できないため、プラグインの実装の審査で確認する。",
        },
      ],
    },
  },
  param("client", ClientId),
  param("secret", PresentedSecret),
  CredentialCheck,
);

export const verifyClientAssertion = extern4(
  {
    name: "verifyClientAssertion",
    summary:
      "クライアント認証の JWT を、署名、必須のクレーム、有効期限、jti の再使用について検証する。client_secret_jwt と private_key_jwt の認証で使う",
    runtime: "plugin.credential.assertion",
    constraint: {
      id: "session/client-auth/verify-assertion",
      title: "クライアント認証の JWT の署名と必須のクレームと有効期限を検証し、jti の再使用を検出する",
      basis: [
        byContract(
          rq.coreClientAuthSecretJwt,
          ["assertion-signature", "assertion-method"],
          "client_secret_jwt の認証のうち、登録済みの client_secret を鍵にした HMAC SHA の署名の検証を、外部関数が担う。",
        ),
        byContract(
          rq.coreClientAuthPrivateKeyJwt,
          ["assertion-signature", "assertion-method"],
          "private_key_jwt の認証のうち、登録済みの公開鍵による署名の検証を、外部関数が担う。",
        ),
        byContract(
          rq.coreJwtClaimsLeadIn,
          ["assertion-required-claims"],
          "必須のクレーム (iss、sub、aud、jti、exp) が揃わない JWT の拒否を、外部関数が担う。必須でないクレームは扱わない。",
        ),
        byContract(rq.coreJwtClaimIss, ["assertion-client"], "iss が client_id と等しいことの検証を、外部関数が担う。"),
        byContract(rq.coreJwtClaimSub, ["assertion-client"], "sub が client_id と等しいことの検証を、外部関数が担う。"),
        byContract(rq.coreJwtClaimAud, ["assertion-audience"], "aud が認可サーバーを識別することの検証を、外部関数が担う。"),
        byContract(
          rq.coreJwtClaimAudShould,
          ["assertion-audience"],
          "aud がトークンエンドポイントの URL を含むことを、SHOULD ではなく必須として、外部関数が検証する。",
        ),
        byContract(rq.coreJwtClaimJti, ["assertion-jti-present", "assertion-jti-unused"], "jti の存在と、再使用の検出を、外部関数が担う。"),
        byContract(rq.coreJwtClaimExp, ["assertion-expiry"], "exp 以降の JWT を受け付けないことを、外部関数が担う。"),
      ],
    },
    contract: {
      vectors: assertionVectors,
      clauses: [
        {
          id: "assertion-method",
          text: "method が ClientSecretJwt のときは、HMAC SHA (HS256、HS384、HS512) の署名だけを受け付ける。method が PrivateKeyJwt のときは、登録済みの公開鍵で検証できる非対称の署名だけを受け付ける。method と署名の種類が合わない JWT と、alg が none の JWT は Rejected を返す。",
        },
        {
          id: "assertion-signature",
          text: "ClientSecretJwt では登録済みの client_secret を鍵に、PrivateKeyJwt では client の登録済みの公開鍵で、JWT の署名を検証する。署名が一致しない JWT、別のクライアントの鍵で署名した JWT、ペイロードを改ざんした JWT は Rejected を返す。登録の無い client は Rejected を返す。",
        },
        {
          id: "assertion-required-claims",
          text: "iss、sub、aud、jti、exp のどれか1つでも欠ける JWT は Rejected を返す。必須でないクレームの有無は、結果に影響しない。",
        },
        {
          id: "assertion-client",
          text: "iss と sub がどちらも client と等しくない JWT は Rejected を返す。iss と sub のどちらか一方だけが client と等しい JWT も Rejected を返す。",
        },
        {
          id: "assertion-audience",
          text: "aud がトークンエンドポイントの URL を含まない JWT は Rejected を返す。aud が複数の値を持つときは、そのうち1つがトークンエンドポイントの URL であれば受け付ける。",
        },
        {
          id: "assertion-expiry",
          text: "now が exp 以上の JWT は Rejected を返す。now が exp より小さい JWT は、他の条項を満たす限り受け付ける。",
        },
        {
          id: "assertion-jti-present",
          text: "jti が空文字列の JWT は Rejected を返す。jti は、client ごとに区別して扱う。",
        },
        {
          id: "assertion-jti-unused",
          text: "同じ client で、有効期限が切れていない JWT として既に受け付けた jti を再び提示した JWT は Rejected を返す。検証の成功と jti の記録は、1つの不可分な操作として行う。署名やクレームの検証に失敗した JWT の jti は記録しない。別の client が同じ jti を使った JWT は、再使用として扱わない。",
        },
      ],
    },
  },
  param("client", ClientId),
  param("method", PresentedMethod),
  param("assertion", ClientAssertion),
  param("now", intT),
  CredentialCheck,
);

export const externs = [verifyClientSecret, verifyClientAssertion] as const;

export const registeredFor = fn1(
  spec("registeredFor", "提示された認証方法に対応する、登録の認証方法を返す"),
  param("presented", PresentedMethod),
  ClientAuthMethod,
  (presented) =>
    matchEnum(
      presented,
      {
        ClientSecretBasic: () => ClientAuthMethod.of("ClientSecretBasic"),
        ClientSecretPost: () => ClientAuthMethod.of("ClientSecretPost"),
        ClientSecretJwt: () => ClientAuthMethod.of("ClientSecretJwt"),
        PrivateKeyJwt: () => ClientAuthMethod.of("PrivateKeyJwt"),
      },
      {
        id: "session/client-auth/presented-method-registered-form",
        title: "提示された認証方法を、同じ名前の登録の認証方法に対応づける",
        basis: [
          partial(rq.coreClientAuthBasic, "client_secret_basic を提示する方法として扱うことだけを扱う。"),
          partial(rq.coreClientAuthPost, "client_secret_post を提示する方法として扱うことだけを扱う。"),
          partial(rq.coreClientAuthSecretJwt, "client_secret_jwt を提示する方法として扱うことだけを扱う。"),
          partial(rq.coreClientAuthPrivateKeyJwt, "private_key_jwt を提示する方法として扱うことだけを扱う。"),
          partial(rq.rfcClientPasswordBasicSupport, "HTTP Basic 認証を client_secret_basic の提示として受け付けることだけを扱う。Authorization ヘッダーの解釈は扱わない。"),
        ],
      },
    ),
);

export const presentedMatches = fn2(
  spec("presentedMatches", "提示された認証方法が、クライアントの登録した認証方法と一致するか判定する"),
  param("registered", ClientAuthMethod),
  param("presented", PresentedMethod),
  boolT,
  (registered, presented) =>
    constraint(
      {
        id: "session/client-auth/method-matches-registration",
        title: "提示した認証方法は、クライアントが登録した認証方法と一致する。一致しなければクライアント認証に失敗する (invalid_client)",
        basis: [
          partial(rq.coreTokenRequestClientAuth, "機密クライアントが登録した方法で認証する義務を、認可サーバーが登録と異なる方法を拒否することで強制する。"),
          partial(rq.rfcInvalidClient, "invalid_client の例のうち、登録と異なる認証方法だけを扱う。HTTP の応答は扱わない。"),
        ],
      },
      registered.eq(registeredFor.call(presented)),
    ),
);

export const authenticateClient = fn2(
  spec(
    "authenticateClient",
    "クライアント認証の提示と、外部関数の照合の結果から、認証済みのクライアント、認証していない公開クライアントの識別、失敗のどれかを返す。失敗は invalid_client に当たり、コードの誤りの invalid_grant (ExchangeError) とは別の型で表す",
  ),
  param("client", ClientId),
  param("presentation", Presentation),
  resultOf(ClientIdentity, ClientAuthError),
  (client, presentation) =>
    ifElse(
      constraint(
        {
          id: "session/client-auth/unknown-client",
          title: "登録されていない client_id は、クライアント認証に失敗する (invalid_client)",
          basis: [partial(rq.rfcInvalidClient, "invalid_client の例のうち、未登録のクライアントだけを扱う。HTTP の応答は扱わない。")],
        },
        registeredClients.keys().contains(client).not(),
      ),
      err(ClientIdentity, ClientAuthError.of("UnknownClient")),
      matchSum(presentation, {
        Multiple: because(
          {
            id: "session/client-auth/multiple-methods",
            title: "1つのリクエストで複数の認証方法が提示されたら、クライアント認証に失敗する (invalid_client)",
            basis: [
              partial(rq.rfcClientAuthOneMethod, "クライアントの禁止事項を、認可サーバーが複数の方法を提示したリクエストを拒否することで強制する。"),
              partial(rq.rfcInvalidClient, "invalid_client の例のうち、認証方法が一意に決まらない場合を扱う。HTTP の応答は扱わない。"),
            ],
          },
          () => err(ClientIdentity, ClientAuthError.of("MultipleMethods")),
        ),
        Absent: () =>
          ifElse(
            constraint(
              {
                id: "session/client-auth/confidential-requires-credentials",
                title: "公開クライアントは client_id の提示だけで識別し、認証されたとは扱わない。機密クライアントは認証情報なしでは認証に失敗する (invalid_client)",
                basis: [
                  applies(rq.rfcExchangeRequireClientAuth),
                  applies(rq.rfcClientAuthPublicNoRely),
                  partial(rq.rfcInvalidClient, "invalid_client の例のうち、認証情報が含まれない場合だけを扱う。HTTP の応答は扱わない。"),
                  partial(rq.rfcTokenClientAuth, "機密クライアントが認証しなければならないことを、認証情報の無いリクエストを拒否することで強制する。"),
                  stricter(rq.rfc9700ClientAuthEnforce, "SHOULD を、実施できるかにかかわらず適用する。機密クライアントの認証情報なしの要求は、必ず拒否する。"),
                ],
              },
              registeredClients.at(client).get("clientType").eq(ClientType.of("Public")),
            ),
            ok(ClientIdentity.of("Identified", client), ClientAuthError),
            err(ClientIdentity, ClientAuthError.of("CredentialsMissing")),
          ),
        Single: arm("presented", (presented) =>
          ifElse(
            presentedMatches.call(
              effectiveAuthMethod.call(registeredClients.at(client).get("tokenEndpointAuthMethod")),
              presented.get("method"),
            ),
            ifElse(
              constraint(
                {
                  id: "session/client-auth/credential-verified",
                  title: "認証情報の照合に成功したときだけ、クライアントを認証済みとする。失敗したらクライアント認証に失敗する (invalid_client)",
                  basis: [
                    partial(
                      rq.rfcExchangeAuthenticateClient,
                      "クライアントを認証する判定を、外部関数の照合の結果を受け取って行う。照合そのものは、外部関数の契約が担保する。",
                    ),
                    partial(
                      rq.coreTokenValidationClientAuth,
                      "クライアントを認証する判定を、外部関数の照合の結果を受け取って行う。照合そのものは、外部関数の契約が担保する。",
                    ),
                    partial(rq.rfcInvalidClient, "invalid_client の例のうち、認証情報が認証に失敗した場合を扱う。HTTP の応答は扱わない。"),
                    byDecision(dec.credentialVerdictFromEnvironment),
                  ],
                },
                presented.get("check").eq(CredentialCheck.of("Verified")),
              ),
              ok(
                ClientIdentity.of("Authenticated", AuthenticatedClient.make({ client, method: presented.get("method") })),
                ClientAuthError,
              ),
              err(ClientIdentity, ClientAuthError.of("CredentialRejected")),
            ),
            err(ClientIdentity, ClientAuthError.of("MethodMismatch")),
          )),
      }),
    ),
);

export const identityClient = fn1(
  spec("identityClient", "認証済みのクライアントか、認証していない公開クライアントの識別から、client_id を取り出す"),
  param("identity", ClientIdentity),
  ClientId,
  (identity) =>
    matchSum(identity, {
      Authenticated: arm("authenticated", (authenticated) => authenticated.get("client")),
      Identified: arm("claimed", (claimed) => claimed),
    }),
);

export const clientAuthFns = [registeredFor, presentedMatches, authenticateClient, identityClient] as const;

const single = (method: "ClientSecretBasic" | "ClientSecretPost" | "ClientSecretJwt" | "PrivateKeyJwt", check: "Verified" | "Rejected") =>
  Presentation.of("Single", Presented.make({ method: PresentedMethod.of(method), check: CredentialCheck.of(check) }));

export const presentationTable = [
  ["absent", Presentation.of("Absent")],
  ["basic_ok", single("ClientSecretBasic", "Verified")],
  ["basic_bad", single("ClientSecretBasic", "Rejected")],
  ["post_ok", single("ClientSecretPost", "Verified")],
  ["post_bad", single("ClientSecretPost", "Rejected")],
  ["secret_jwt_ok", single("ClientSecretJwt", "Verified")],
  ["private_key_jwt_ok", single("PrivateKeyJwt", "Verified")],
  ["private_key_jwt_bad", single("PrivateKeyJwt", "Rejected")],
  ["multiple", Presentation.of("Multiple")],
] as const;
