import {
  arm, because, bool, boolT, byDecision, constant, constraint, fn1, fn2, fn3, fn5, ifElse, int, intT, mapOf, matchOption, matchSum, none, optionOf, setLit,
  setOf, some,
} from "../../src/dsl/core.ts";
import type { FnSpec, P, T } from "../../src/dsl/core.ts";
import * as dec from "./decisions.ts";
import { originMatches, requestFresh } from "./rules.ts";
import { AuthRequest, RequestBindingId, RequestCookie, RequestId } from "./types.ts";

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

export const countedRequestCookies = fn3(
  spec("countedRequestCookies", "ブラウザが送ったリクエストの Cookie のうち、本数に数えるものの識別子を集める"),
  param("requests", mapOf(RequestId, AuthRequest)),
  param("requestCookies", mapOf(RequestId, optionOf(RequestBindingId))),
  param("now", intT),
  setOf(RequestId),
  (requests, requestCookies, now) =>
    requestCookies.keys().fold(setLit(RequestId), "found", "candidate", (found, candidate) =>
      ifElse(
        requestCookieCounted.call(recordedRequest.call(requests, candidate), requestCookies.at(candidate), now),
        found.union(setLit(RequestId, candidate)),
        found,
      )),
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

export const retainedRequestCookies = fn3(
  spec("retainedRequestCookies", "本数に数えるリクエストの Cookie のうち、ブラウザに残すものの識別子を集める。capacity には、残せる本数を渡す"),
  param("requests", mapOf(RequestId, AuthRequest)),
  param("counted", setOf(RequestId)),
  param("capacity", intT),
  setOf(RequestId),
  (requests, counted, capacity) =>
    counted.fold(setLit(RequestId), "found", "candidate", (found, candidate) =>
      ifElse(
        constraint(
          {
            id: "session/response/retain-newer-request-cookie",
            title: "本数に数える Cookie は、期限が同じか遅い Cookie の数が、自身を含めて残せる本数以下のときだけ残す",
            basis: [byDecision(dec.requestCookieLimitDecision)],
          },
          counted.filter("other", (other) => requests.at(other).get("expiresAt").ge(requests.at(candidate).get("expiresAt"))).size().le(capacity),
        ),
        found.union(setLit(RequestId, candidate)),
        found,
      )),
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
      retainedRequestCookies.call(
        requests,
        countedRequestCookies.call(requests, requestCookies, now).exclude(setLit(RequestId, rid)),
        requestCookieCapacity.call(issued),
      ),
    ),
);

export const requestCookieLimitFns = [
  requestCookieLimitAllowed, recordedRequest, requestCookieCounted, countedRequestCookies, requestCookieCapacity, retainedRequestCookies, removedRequestCookies,
] as const;
