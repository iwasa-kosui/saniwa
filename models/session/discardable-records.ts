import { arm, bool, boolT, byDecision, constraint, fn2, fn3, ifElse, intT, mapOf, matchSum } from "../../src/dsl/core.ts";
import type { FnSpec, P, T } from "../../src/dsl/core.ts";
import * as dec from "./decisions.ts";
import { notExpired, requestFresh } from "./rules.ts";
import { AuthRequest, Code, Token, TokenId } from "./types.ts";
import { tokenFresh } from "./user-info.ts";

const param = <A>(name: string, t: T<A>): P<A> => [name, t];
const spec = (name: string, summary: string): FnSpec => ({ name, summary });

const hostDuties =
  "組み込むアプリケーションは、記録の読み出し、判定、削除を、同じトランザクションで行う。記録を消した後の操作には、now より前の時刻を渡さない。複数のサーバーの時計がずれる場合、アプリケーションは、現在時刻からずれの最大の幅を引いた時刻を now に渡す。アプリケーションは、消した記録の識別子を、新しい記録に再利用しない";

export const requestDiscardable = fn2(
  spec("requestDiscardable", `認可リクエストの記録を消してよいか判定する。${hostDuties}。アプリケーションは、リクエストの期限を越えて、開始を呼び直さない。記録を消した後に同じ識別子で開始を呼び直すと、saniwa は新しいリクエストを開始する`),
  param("req", AuthRequest),
  param("now", intT),
  boolT,
  (req, now) =>
    constraint(
      {
        id: "session/discard/expired-request",
        title: "認可リクエストの記録は、リクエストの状態によらず、期限を過ぎた後だけ消してよい",
        basis: [byDecision(dec.discardableRecords), byDecision(dec.expiredRequestScreen)],
      },
      requestFresh.call(req, now).not(),
    ),
);

export const tokenDiscardable = fn2(
  spec("tokenDiscardable", `アクセストークンの記録を消してよいか判定する。${hostDuties}`),
  param("token", Token),
  param("now", intT),
  boolT,
  (token, now) =>
    constraint(
      {
        id: "session/discard/expired-token",
        title: "アクセストークンの記録は、失効したかによらず、期限を過ぎた後だけ消してよい",
        basis: [byDecision(dec.discardableRecords)],
      },
      tokenFresh.call(token, now).not(),
    ),
);

export const codeDiscardable = fn3(
  spec(
    "codeDiscardable",
    `認可コードの記録を消してよいか判定する。tokens には、アクセストークンの記録の Map を渡す。規則は、使用済みのコードに記録した識別子で、発行したトークンの記録を tokens から探す。記録が無ければ、規則はコードの記録を消してよいと判定する。このため、アプリケーションは、すべてのトークンの記録を持つ Map か、規則が参照した記録を保存先から読み込む Map を渡す。一部のトークンの記録だけを、すべての記録を持つ Map として渡してはならない。規則が参照した記録を読み込めなかった場合、アプリケーションは、判定の結果を使わず、コードの記録を消さない。${hostDuties}`,
  ),
  param("code", Code),
  param("tokens", mapOf(TokenId, Token)),
  param("now", intT),
  boolT,
  (code, tokens, now) =>
    matchSum(code.get("state"), {
      Issued: () =>
        constraint(
          {
            id: "session/discard/expired-code",
            title: "未使用の認可コードの記録は、コードの期限を過ぎた後だけ消してよい",
            basis: [byDecision(dec.discardableRecords)],
          },
          notExpired.call(code, now).not(),
        ),
      Used: arm("tokenId", (tokenId) =>
        ifElse(
          constraint(
            {
              id: "session/discard/used-code-without-token",
              title: "使用済みの認可コードの記録は、発行したアクセストークンの記録が無ければ消してよい",
              basis: [byDecision(dec.usedCodeKept)],
            },
            tokens.has(tokenId),
          ),
          constraint(
            {
              id: "session/discard/used-code-with-expired-token",
              title: "使用済みの認可コードの記録は、コードの期限によらず、発行したアクセストークンが期限を過ぎた後だけ消してよい",
              basis: [byDecision(dec.usedCodeKept)],
            },
            tokenDiscardable.call(tokens.at(tokenId), now),
          ),
          bool(true),
        )),
    }),
);

export const discardableRecordFns = [requestDiscardable, tokenDiscardable, codeDiscardable] as const;
