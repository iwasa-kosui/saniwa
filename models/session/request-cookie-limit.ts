import {
  arm, because, bool, boolT, byDecision, constant, constraint, fn1, fn2, fn3, fn4, fn5, ifElse, int, intT, letIn, mapOf, matchOption, matchSum, none, optionOf, setLit,
  setOf, some,
} from "../../src/dsl/core.ts";
import type { FnSpec, P, T } from "../../src/dsl/core.ts";
import * as dec from "./decisions.ts";
import { originMatches, requestFresh } from "./rules.ts";
import { AuthRequest, RequestBindingId, RequestCookie, RequestCookieRetention, RequestId } from "./types.ts";

const param = <A>(name: string, t: T<A>): P<A> => [name, t];
const spec = (name: string, summary: string): FnSpec => ({ name, summary });

export const requestCookieLimit = constant("requestCookieLimit", intT, int(2), {
  id: "session/request/cookie-limit",
  title: "1つのブラウザに残すリクエストの Cookie の本数の上限を、2本とする",
  basis: [byDecision(dec.requestCookieLimitDecision)],
});

export const requestCookieLimitAllowed = fn1(
  spec("requestCookieLimitAllowed", "設定で渡すリクエストの Cookie の本数の上限が、許す範囲にあるか判定する"),
  param("limit", intT),
  boolT,
  (limit) =>
    constraint(
      {
        id: "session/config/request-cookie-limit",
        title: "リクエストの Cookie の本数の上限は、2以上49以下とする",
        basis: [byDecision(dec.requestCookieLimitDecision), byDecision(dec.configChecked)],
      },
      limit.ge(int(2)).and(limit.le(int(49))),
    ),
);

export const recordedRequest = fn2(
  spec("recordedRequest", "識別子に対応するリクエストの記録を返す。記録が無ければ None を返す"),
  param("requests", mapOf(RequestId, AuthRequest)),
  param("rid", RequestId),
  optionOf(AuthRequest),
  (requests, rid) =>
    ifElse(
      constraint(
        {
          id: "session/response/recorded-request",
          title: "識別子に対応する記録が無ければ、存在しないリクエストとして扱う",
          basis: [byDecision(dec.fixedScreenForOtherBrowser), byDecision(dec.unusableRequestCookies)],
        },
        requests.has(rid),
      ),
      some(requests.at(rid)),
      none(AuthRequest),
    ),
);

export const requestCookieCounted = fn3(
  spec("requestCookieCounted", "ブラウザが送ったリクエストの Cookie を、本数に数えるか判定する。リクエストの続行に使える Cookie だけを数える"),
  param("request", optionOf(AuthRequest)),
  param("presented", optionOf(RequestBindingId)),
  param("now", intT),
  boolT,
  (request, presented, now) =>
    matchOption(request, {
      Some: arm("req", (req) =>
        constraint(
          {
            id: "session/response/count-fresh-request-cookie",
            title: "期限を過ぎたリクエストの Cookie は、本数に数えず、削除の対象にする",
            basis: [byDecision(dec.unusableRequestCookies)],
          },
          requestFresh.call(req, now),
        )
          .and(constraint(
            {
              id: "session/response/count-matching-request-cookie",
              title: "値がリクエストの記録と一致しない Cookie と、値を読み取れない Cookie は、本数に数えず、削除の対象にする",
              basis: [byDecision(dec.unusableRequestCookies)],
            },
            originMatches.call(presented, req),
          ))
          .and(constraint(
            {
              id: "session/response/count-pending-request-cookie",
              title: "操作待ちでないリクエストの Cookie は、本数に数えず、削除の対象にする",
              basis: [byDecision(dec.unusableRequestCookies)],
            },
            matchSum(req.get("state"), { Pending: () => bool(true), Issued: () => bool(false), Failed: () => bool(false) }),
          ))),
      None: because(
        {
          id: "session/response/count-recorded-request-cookie",
          title: "記録の無いリクエストの Cookie は、本数に数えず、削除の対象にする",
          basis: [byDecision(dec.unusableRequestCookies)],
        },
        () => bool(false),
      ),
    }),
);

export const requestCookieCapacity = fn1(
  spec("requestCookieCapacity", "ブラウザが送ったリクエストの Cookie のうち、残せる本数を決める。issued には、この開始で発行する Cookie を渡す"),
  param("issued", optionOf(RequestCookie)),
  intT,
  (issued) =>
    matchOption(
      issued,
      { Some: () => requestCookieLimit.sub(int(1)), None: () => requestCookieLimit },
      {
        id: "session/response/count-issued-request-cookie",
        title: "この開始で Cookie を発行するときは、発行する1本を含めて上限に収める",
        basis: [byDecision(dec.requestCookieLimitDecision)],
      },
    ),
);

export const earliestRequestExpiry = fn3(
  spec("earliestRequestExpiry", "リクエストの期限のうち、最も早いものを求める。first には、比較を始めるリクエストの識別子を渡す"),
  param("requests", mapOf(RequestId, AuthRequest)),
  param("rids", setOf(RequestId)),
  param("first", RequestId),
  intT,
  (requests, rids, first) =>
    rids.fold(requests.at(first).get("expiresAt"), "earliest", "rid", (earliest, rid) =>
      ifElse(
        constraint(
          {
            id: "session/response/earliest-request-expiry",
            title: "本数に数える Cookie の新旧は、リクエストの期限で比べる",
            basis: [byDecision(dec.requestCookieLimitDecision)],
          },
          requests.at(rid).get("expiresAt").lt(earliest),
        ),
        requests.at(rid).get("expiresAt"),
        earliest,
      )),
);

export const dropRequestCookiesAt = fn3(
  spec("dropRequestCookiesAt", "残す候補のリクエストの Cookie から、期限が expiry のものをすべて落とし、落とした期限を記録する"),
  param("requests", mapOf(RequestId, AuthRequest)),
  param("held", setOf(RequestId)),
  param("expiry", intT),
  RequestCookieRetention,
  (requests, held, expiry) =>
    RequestCookieRetention.make({
      candidates: held.fold(held, "kept", "rid", (kept, rid) =>
        ifElse(
          constraint(
            {
              id: "session/response/drop-request-cookies-of-same-expiry",
              title: "期限が同じ Cookie は、識別子で順序を決めず、まとめて落とす",
              basis: [byDecision(dec.requestCookieLimitDecision)],
            },
            requests.at(rid).get("expiresAt").eq(expiry),
          ),
          kept.exclude(setLit(RequestId, rid)),
          kept,
        )),
      droppedUntil: some(expiry),
    }),
);

export const retainRequestCookie = fn4(
  spec(
    "retainRequestCookie",
    "本数に数えるリクエストの Cookie を1本加えて、残す候補を決め直す。候補が残せる本数を超えたら、期限が最も早い候補を落とす。retention の droppedUntil は、それまでに落とした Cookie の最も遅い期限である",
  ),
  param("requests", mapOf(RequestId, AuthRequest)),
  param("retention", RequestCookieRetention),
  param("rid", RequestId),
  param("capacity", intT),
  RequestCookieRetention,
  (requests, retention, rid, capacity) =>
    letIn("held", retention.get("candidates").union(setLit(RequestId, rid)), (held) =>
      ifElse(
        constraint(
          {
            id: "session/response/skip-older-request-cookie",
            title: "落とした Cookie と期限が同じか、それより早い Cookie は残さない",
            basis: [byDecision(dec.requestCookieLimitDecision)],
          },
          matchOption(retention.get("droppedUntil"), {
            Some: arm("dropped", (dropped) => requests.at(rid).get("expiresAt").le(dropped)),
            None: () => bool(false),
          }),
        ),
        retention,
        ifElse(
          constraint(
            {
              id: "session/response/retain-newer-request-cookie",
              title: "候補の数が残せる本数以下なら、候補をすべて残す",
              basis: [byDecision(dec.requestCookieLimitDecision)],
            },
            held.size().le(capacity),
          ),
          retention.with({ candidates: held }),
          dropRequestCookiesAt.call(requests, held, earliestRequestExpiry.call(requests, held, rid)),
        ),
      )),
);

export const retainedRequestCookies = fn5(
  spec(
    "retainedRequestCookies",
    "ブラウザが送ったリクエストの Cookie のうち、ブラウザに残すものの識別子を集める。excluded には、対象から除くリクエストの識別子を渡し、capacity には、残せる本数を渡す。残すのは、本数に数える Cookie のうち、期限が同じか遅いものの数が、自身を含めて残せる本数以下のものである。結果は、Cookie を調べる順序によらない",
  ),
  param("requests", mapOf(RequestId, AuthRequest)),
  param("requestCookies", mapOf(RequestId, optionOf(RequestBindingId))),
  param("excluded", RequestId),
  param("now", intT),
  param("capacity", intT),
  setOf(RequestId),
  (requests, requestCookies, excluded, now, capacity) =>
    requestCookies.keys().exclude(setLit(RequestId, excluded)).fold(
      RequestCookieRetention.make({ candidates: setLit(RequestId), droppedUntil: none(intT) }),
      "retention",
      "rid",
      (retention, rid) =>
        ifElse(
          requestCookieCounted.call(recordedRequest.call(requests, rid), requestCookies.at(rid), now),
          retainRequestCookie.call(requests, retention, rid, capacity),
          retention,
        ),
    ).get("candidates"),
);

export const removedRequestCookies = fn5(
  spec(
    "removedRequestCookies",
    "認可リクエストの開始の応答で、ブラウザから削除するリクエストの Cookie の識別子を決める。rid には、この開始のリクエストの識別子を渡す。このリクエストの Cookie と、残す Cookie を除いて、ブラウザが送ったすべてのリクエストの Cookie を削除の対象にする",
  ),
  param("requests", mapOf(RequestId, AuthRequest)),
  param("requestCookies", mapOf(RequestId, optionOf(RequestBindingId))),
  param("rid", RequestId),
  param("now", intT),
  param("issued", optionOf(RequestCookie)),
  setOf(RequestId),
  (requests, requestCookies, rid, now, issued) =>
    requestCookies.keys().exclude(setLit(RequestId, rid)).exclude(
      retainedRequestCookies.call(requests, requestCookies, rid, now, requestCookieCapacity.call(issued)),
    ),
);

export const requestCookieLimitFns = [
  requestCookieLimitAllowed, recordedRequest, requestCookieCounted, requestCookieCapacity, earliestRequestExpiry, dropRequestCookiesAt, retainRequestCookie,
  retainedRequestCookies, removedRequestCookies,
] as const;
