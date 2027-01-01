import { add, durationType, err, none, ok, seconds, some, sub, ValueMap } from "../../../generated/typescript/runtime.ts";
import type { Brand, Int, Option, Result } from "../../../generated/typescript/runtime.ts";
import type { Username } from "../host/accounts.ts";
import { lookup, orElse } from "../option.ts";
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
};
type ThrottleUnit = keyof ThrottlePolicy;
export const ThrottlePolicy = {
  parse: (input: Readonly<Record<ThrottleUnit, ThrottleRuleInput>>): Result<ThrottlePolicy, InvalidThrottle> => {
    const usernameAndSource = ThrottleRule.parse(input.usernameAndSource);
    const source = ThrottleRule.parse(input.source);
    const username = ThrottleRule.parse(input.username);
    const registration = ThrottleRule.parse(input.registration);
    return usernameAndSource.kind === "Ok" && source.kind === "Ok" && username.kind === "Ok" && registration.kind === "Ok"
      ? ok({ usernameAndSource: usernameAndSource.value, source: source.value, username: username.value, registration: registration.value })
      : err("InvalidLoginThrottle");
  },
};

export type AttemptId = Brand<number, "AttemptId">;
export const AttemptId = {
  none: 0 as AttemptId,
  next: (id: AttemptId): AttemptId => (id + 1) as AttemptId,
};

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
};

type Histories = ValueMap<ThrottleKey, AttemptHistory>;

const historyIn = (histories: Histories, key: ThrottleKey): AttemptHistory => orElse(lookup(histories, key), () => AttemptHistory.none);

const stored = (histories: Histories, key: ThrottleKey, history: AttemptHistory): Histories => {
  if (history.length > 0) return histories.put(key, history);
  return histories.has(key)
    ? ValueMap.from([...histories].filter(([{ unit, subject }]) => unit !== key.unit || subject !== key.subject))
    : histories;
};

const throttle: unique symbol = Symbol("LoginThrottle");
export type LoginThrottle = { readonly [throttle]: true; readonly issued: AttemptId; readonly histories: Histories };

const reservation: unique symbol = Symbol("LoginReservation");
export type LoginReservation = {
  readonly [reservation]: true;
  readonly id: AttemptId;
  readonly pair: ThrottleKey;
  readonly source: ThrottleKey;
  readonly username: ThrottleKey;
};

export type LoginAttempted = { readonly throttle: LoginThrottle; readonly reservation: LoginReservation };
export type LoginRefused = { readonly throttle: LoginThrottle; readonly refusal: ThrottleRefusal };

const throttleOf = (issued: AttemptId, histories: Histories): LoginThrottle => ({ [throttle]: true, issued, histories });

type Admitted = { readonly throttle: LoginThrottle; readonly id: AttemptId };

const admit = (
  { issued, histories }: LoginThrottle, policy: ThrottlePolicy, keys: readonly ThrottleKey[], now: Int,
): Result<Admitted, LoginRefused> => {
  const current = keys.reduce((all, key) => stored(all, key, AttemptHistory.recent(historyIn(all, key), policy[key.unit], now)), histories);
  const refusal = refusalOf(keys.map((key) => [historyIn(current, key), policy[key.unit]] as const), now);
  if (refusal.kind === "Some") return err({ throttle: throttleOf(issued, current), refusal: refusal.value });
  const id = AttemptId.next(issued);
  const added = keys.reduce((all, key) => all.put(key, AttemptHistory.started(historyIn(all, key), id, now)), current);
  return ok({ throttle: throttleOf(id, added), id });
};

type Settlement = (history: AttemptHistory, id: AttemptId) => AttemptHistory;

const settle = (
  { issued, histories }: LoginThrottle, policy: ThrottlePolicy, changes: readonly (readonly [ThrottleKey, Settlement])[], id: AttemptId, now: Int,
): LoginThrottle =>
  throttleOf(issued, changes.reduce(
    (all, [key, settlement]) => stored(all, key, settlement(AttemptHistory.recent(historyIn(all, key), policy[key.unit], now), id)),
    histories,
  ));

export const LoginThrottle = {
  empty: (): LoginThrottle => throttleOf(AttemptId.none, ValueMap.of()),
  reserveLogin: (
    current: LoginThrottle, policy: ThrottlePolicy, username: Username, source: RequestSource, now: Int,
  ): Result<LoginAttempted, LoginRefused> => {
    const keys = {
      pair: ThrottleKey.usernameAndSource(username, source),
      source: ThrottleKey.source(source),
      username: ThrottleKey.username(username),
    };
    const admitted = admit(current, policy, [keys.pair, keys.source, keys.username], now);
    return admitted.kind === "Ok"
      ? ok({ throttle: admitted.value.throttle, reservation: { [reservation]: true, id: admitted.value.id, ...keys } })
      : admitted;
  },
  fail: (current: LoginThrottle, policy: ThrottlePolicy, { id, pair, source, username }: LoginReservation, now: Int): LoginThrottle =>
    settle(current, policy, [[pair, AttemptHistory.failed], [source, AttemptHistory.failed], [username, AttemptHistory.failed]], id, now),
  succeed: (current: LoginThrottle, policy: ThrottlePolicy, { id, pair, source, username }: LoginReservation, now: Int): LoginThrottle =>
    settle(current, policy, [[pair, AttemptHistory.cleared], [source, AttemptHistory.withdrawn], [username, AttemptHistory.withdrawn]], id, now),
  reserveRegistration: (current: LoginThrottle, policy: ThrottlePolicy, source: RequestSource, now: Int): Result<LoginThrottle, LoginRefused> => {
    const key = ThrottleKey.registration(source);
    const admitted = admit(current, policy, [key], now);
    return admitted.kind === "Ok"
      ? ok(settle(admitted.value.throttle, policy, [[key, AttemptHistory.failed]], admitted.value.id, now))
      : admitted;
  },
  discardLapsed: ({ issued, histories }: LoginThrottle, policy: ThrottlePolicy, now: Int): LoginThrottle =>
    throttleOf(issued, ValueMap.from([...histories].flatMap(([key, history]) => {
      const recent = AttemptHistory.recent(history, policy[key.unit], now);
      return recent.length > 0 ? [[key, recent] as const] : [];
    }))),
};
