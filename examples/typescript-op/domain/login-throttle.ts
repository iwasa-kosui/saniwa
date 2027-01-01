import { add, durationType, err, idType, none, ok, seconds, some, sub } from "../../../generated/typescript/runtime.ts";
import type { Brand, Int, Option, Result } from "../../../generated/typescript/runtime.ts";
import type { Username } from "../host/accounts.ts";
import type { RequestSource } from "./request-source.ts";

export type InvalidThrottle = "InvalidLoginThrottle";

export type AttemptLimit = Brand<number, "AttemptLimit">;
const isAttemptLimit = (input: unknown): input is AttemptLimit =>
  typeof input === "number" && Number.isSafeInteger(input) && input >= 1 && input <= 10_000;
export const AttemptLimit = {
  parse: (input: unknown): Result<AttemptLimit, InvalidThrottle> => (isAttemptLimit(input) ? ok(input) : err("InvalidLoginThrottle")),
};

export type ThrottlePeriod = Brand<number, "ThrottlePeriod">;
export const ThrottlePeriod = durationType<ThrottlePeriod>("ThrottlePeriod", { min: 1, max: 604_800 });

export type ThrottleRuleInput = { readonly attempts: unknown; readonly windowSeconds: unknown };
export type ThrottleRule = { readonly limit: AttemptLimit; readonly window: ThrottlePeriod };
export const ThrottleRule = {
  parse: ({ attempts, windowSeconds }: ThrottleRuleInput): Result<ThrottleRule, InvalidThrottle> => {
    const limit = AttemptLimit.parse(attempts);
    const window = ThrottlePeriod.parse(windowSeconds);
    return limit.kind === "Ok" && window.kind === "Ok" ? ok({ limit: limit.value, window: window.value }) : err("InvalidLoginThrottle");
  },
};

export type ThrottlePolicy = {
  readonly usernameAndSource: ThrottleRule;
  readonly source: ThrottleRule;
  readonly username: ThrottleRule;
  readonly registration: ThrottleRule;
  readonly authorization: ThrottleRule;
};
type ThrottleUnit = keyof ThrottlePolicy;
export const ThrottlePolicy = {
  parse: (input: Readonly<Record<ThrottleUnit, ThrottleRuleInput>>): Result<ThrottlePolicy, InvalidThrottle> => {
    const usernameAndSource = ThrottleRule.parse(input.usernameAndSource);
    const source = ThrottleRule.parse(input.source);
    const username = ThrottleRule.parse(input.username);
    const registration = ThrottleRule.parse(input.registration);
    const authorization = ThrottleRule.parse(input.authorization);
    return usernameAndSource.kind === "Ok" && source.kind === "Ok" && username.kind === "Ok" && registration.kind === "Ok" && authorization.kind === "Ok"
      ? ok({
        usernameAndSource: usernameAndSource.value, source: source.value, username: username.value, registration: registration.value,
        authorization: authorization.value,
      })
      : err("InvalidLoginThrottle");
  },
};

export type AttemptId = Brand<string, "AttemptId">;
export const AttemptId = idType<AttemptId>("AttemptId");

const attempt: unique symbol = Symbol("AttemptRecord");
export type Verifying = { readonly [attempt]: true; readonly kind: "Verifying"; readonly id: AttemptId; readonly at: Int };
export type Failed = { readonly [attempt]: true; readonly kind: "Failed"; readonly id: AttemptId; readonly at: Int };
export type AttemptRecord = Verifying | Failed;

const presumedFailedAfter = ThrottlePeriod.from(30);

export const AttemptRecord = {
  verifying: (id: AttemptId, at: Int): Verifying => ({ [attempt]: true, kind: "Verifying", id, at }),
  failed: ({ id, at }: Verifying): Failed => ({ [attempt]: true, kind: "Failed", id, at }),
  notAfter: (record: AttemptRecord, now: Int): AttemptRecord => (record.at <= now ? record : { ...record, at: now }),
  countsAsFailed: (record: AttemptRecord, now: Int) => record.kind === "Failed" || add(record.at, seconds(presumedFailedAfter)) <= now,
};

export type AttemptHistory = readonly AttemptRecord[];
export const AttemptHistory = {
  none: [] as AttemptHistory,
  recent: (history: AttemptHistory, { window }: ThrottleRule, now: Int): AttemptHistory =>
    history.map((record) => AttemptRecord.notAfter(record, now)).filter((record) => record.at > sub(now, seconds(window))),
  started: (history: AttemptHistory, id: AttemptId, now: Int): AttemptHistory => [...history, AttemptRecord.verifying(id, now)],
  failed: (history: AttemptHistory, id: AttemptId): AttemptHistory =>
    history.map((record) => (record.id === id && record.kind === "Verifying" ? AttemptRecord.failed(record) : record)),
  withdrawn: (history: AttemptHistory, id: AttemptId): AttemptHistory => history.filter((record) => record.id !== id),
  cleared: (history: AttemptHistory, id: AttemptId): AttemptHistory =>
    history.some((record) => record.id === id) ? history.filter((record) => record.kind === "Verifying" && record.id !== id) : history,
  wait: (history: AttemptHistory, { limit, window }: ThrottleRule, now: Int): Option<ThrottlePeriod> => {
    const freeing = history[history.length - limit];
    return freeing === undefined ? none() : some(ThrottlePeriod.from(sub(add(freeing.at, seconds(window)), now)));
  },
  reachedByFailures: (history: AttemptHistory, { limit }: ThrottleRule, now: Int) =>
    history.filter((record) => AttemptRecord.countsAsFailed(record, now)).length >= limit,
};

export type ThrottleRefusal = { readonly kind: "LimitReached" | "Busy"; readonly retryAfter: ThrottlePeriod };

const inProgressRetry = ThrottlePeriod.from(1);

const refusalOf = (checked: readonly (readonly [AttemptHistory, ThrottleRule])[], now: Int): Option<ThrottleRefusal> => {
  const waits = checked.flatMap(([history, rule]) => {
    const wait = AttemptHistory.wait(history, rule, now);
    return wait.kind === "Some" ? [wait.value] : [];
  });
  if (waits.length === 0) return none();
  return some(checked.some(([history, rule]) => AttemptHistory.reachedByFailures(history, rule, now))
    ? { kind: "LimitReached", retryAfter: ThrottlePeriod.from(Math.max(...waits)) }
    : { kind: "Busy", retryAfter: inProgressRetry });
};

export type ThrottleSubject = Brand<string, "ThrottleSubject">;
export type ThrottleKey = { readonly unit: ThrottleUnit; readonly subject: ThrottleSubject };
const keyFor = (unit: ThrottleUnit, ...parts: readonly (Username | RequestSource)[]): ThrottleKey =>
  ({ unit, subject: JSON.stringify(parts) as ThrottleSubject });
export const ThrottleKey = {
  usernameAndSource: (username: Username, source: RequestSource): ThrottleKey => keyFor("usernameAndSource", username, source),
  source: (source: RequestSource): ThrottleKey => keyFor("source", source),
  username: (username: Username): ThrottleKey => keyFor("username", username),
  registration: (source: RequestSource): ThrottleKey => keyFor("registration", source),
  authorization: (source: RequestSource): ThrottleKey => keyFor("authorization", source),
};

const entry: unique symbol = Symbol("ThrottleEntry");
export type ThrottleEntry = { readonly [entry]: true; readonly key: ThrottleKey; readonly history: AttemptHistory };
export const ThrottleEntry = {
  of: (key: ThrottleKey, history: AttemptHistory): ThrottleEntry => ({ [entry]: true, key, history }),
  empty: (key: ThrottleKey): ThrottleEntry => ThrottleEntry.of(key, AttemptHistory.none),
};
export type ThrottleEntries = readonly ThrottleEntry[];

const reservation: unique symbol = Symbol("LoginReservation");
export type LoginReservation = {
  readonly [reservation]: true;
  readonly id: AttemptId;
  readonly pair: ThrottleKey;
  readonly source: ThrottleKey;
  readonly username: ThrottleKey;
};
export const LoginReservation = {
  of: (id: AttemptId, username: Username, source: RequestSource): LoginReservation => ({
    [reservation]: true,
    id,
    pair: ThrottleKey.usernameAndSource(username, source),
    source: ThrottleKey.source(source),
    username: ThrottleKey.username(username),
  }),
  keys: ({ pair, source, username }: LoginReservation): readonly ThrottleKey[] => [pair, source, username],
};

const authorizationReservation: unique symbol = Symbol("AuthorizationReservation");
export type AuthorizationReservation = { readonly [authorizationReservation]: true; readonly id: AttemptId; readonly source: ThrottleKey };
export const AuthorizationReservation = {
  of: (id: AttemptId, source: RequestSource): AuthorizationReservation =>
    ({ [authorizationReservation]: true, id, source: ThrottleKey.authorization(source) }),
};

export type AttemptRefused = { readonly entries: ThrottleEntries; readonly refusal: ThrottleRefusal };

const recentAt = ({ key, history }: ThrottleEntry, policy: ThrottlePolicy, now: Int): ThrottleEntry =>
  ThrottleEntry.of(key, AttemptHistory.recent(history, policy[key.unit], now));

const admit = (entries: ThrottleEntries, policy: ThrottlePolicy, id: AttemptId, now: Int): Result<ThrottleEntries, AttemptRefused> => {
  const current = entries.map((each) => recentAt(each, policy, now));
  const refusal = refusalOf(current.map(({ key, history }) => [history, policy[key.unit]] as const), now);
  return refusal.kind === "Some"
    ? err({ entries: current, refusal: refusal.value })
    : ok(current.map(({ key, history }) => ThrottleEntry.of(key, AttemptHistory.started(history, id, now))));
};

type Settlement = (history: AttemptHistory, id: AttemptId) => AttemptHistory;

const settle = (
  entries: ThrottleEntries, policy: ThrottlePolicy, id: AttemptId, now: Int, settlementFor: (unit: ThrottleUnit) => Settlement,
): ThrottleEntries =>
  entries.map((each) => {
    const { key, history } = recentAt(each, policy, now);
    return ThrottleEntry.of(key, settlementFor(key.unit)(history, id));
  });

const admitAndCount = (entries: ThrottleEntries, policy: ThrottlePolicy, id: AttemptId, now: Int): Result<ThrottleEntries, AttemptRefused> => {
  const admitted = admit(entries, policy, id, now);
  return admitted.kind === "Ok" ? ok(settle(admitted.value, policy, id, now, () => AttemptHistory.failed)) : admitted;
};

export const LoginThrottle = {
  reserveLogin: admit,
  fail: (entries: ThrottleEntries, policy: ThrottlePolicy, id: AttemptId, now: Int): ThrottleEntries =>
    settle(entries, policy, id, now, () => AttemptHistory.failed),
  succeed: (entries: ThrottleEntries, policy: ThrottlePolicy, id: AttemptId, now: Int): ThrottleEntries =>
    settle(entries, policy, id, now, (unit) => (unit === "usernameAndSource" ? AttemptHistory.cleared : AttemptHistory.withdrawn)),
  reserveRegistration: admitAndCount,
  reserveAuthorization: admitAndCount,
  withdrawAuthorization: (entries: ThrottleEntries, policy: ThrottlePolicy, id: AttemptId, now: Int): ThrottleEntries =>
    settle(entries, policy, id, now, () => AttemptHistory.withdrawn),
  discardLapsed: recentAt,
};
