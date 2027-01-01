import { add, durationType, err, none, ok, seconds, some, sub, ValueMap } from "../../../generated/typescript/runtime.ts";
import type { Brand, Int, Option, Result } from "../../../generated/typescript/runtime.ts";
import type { Username } from "../host/accounts.ts";
import { lookup } from "../option.ts";
import type { RequestSource } from "./request-source.ts";

export type InvalidThrottle = "InvalidLoginThrottle";

export type AttemptLimit = Brand<number, "AttemptLimit">;
const isAttemptLimit = (input: unknown): input is AttemptLimit =>
  typeof input === "number" && Number.isSafeInteger(input) && input >= 1 && input <= 1_000_000;
export const AttemptLimit = {
  parse: (input: unknown): Result<AttemptLimit, InvalidThrottle> => (isAttemptLimit(input) ? ok(input) : err("InvalidLoginThrottle")),
};

export type AttemptCount = Brand<number, "AttemptCount">;
export const AttemptCount = {
  none: 0 as AttemptCount,
  total: (a: AttemptCount, b: AttemptCount): AttemptCount => (a + b) as AttemptCount,
  next: (count: AttemptCount): AttemptCount => (count + 1) as AttemptCount,
  previous: (count: AttemptCount): AttemptCount => Math.max(count - 1, 0) as AttemptCount,
};

export type ThrottlePeriod = Brand<number, "ThrottlePeriod">;
export const ThrottlePeriod = durationType<ThrottlePeriod>("ThrottlePeriod", { min: 1, max: 604_800 });

export type ThrottleRule = { readonly limit: AttemptLimit; readonly window: ThrottlePeriod; readonly block: ThrottlePeriod };
export const ThrottleRule = {
  parse: (attempts: unknown, windowSeconds: unknown, blockSeconds: unknown): Result<ThrottleRule, InvalidThrottle> => {
    const limit = AttemptLimit.parse(attempts);
    const window = ThrottlePeriod.parse(windowSeconds);
    const block = ThrottlePeriod.parse(blockSeconds);
    return limit.kind === "Ok" && window.kind === "Ok" && block.kind === "Ok" && block.value >= window.value
      ? ok({ limit: limit.value, window: window.value, block: block.value })
      : err("InvalidLoginThrottle");
  },
};

export type ThrottlePolicy = {
  readonly usernameAndSource: ThrottleRule;
  readonly source: ThrottleRule;
  readonly username: ThrottleRule;
  readonly registration: ThrottleRule;
};

export type ThrottleRefusal = { readonly kind: "Blocked" | "Busy"; readonly retryAfter: ThrottlePeriod };

const inProgressRetry = ThrottlePeriod.from(1);

const counter: unique symbol = Symbol("Counter");
export type Counting = {
  readonly [counter]: true;
  readonly kind: "Counting";
  readonly resetsAt: Int;
  readonly failures: AttemptCount;
  readonly pending: AttemptCount;
};
export type Blocked = { readonly [counter]: true; readonly kind: "Blocked"; readonly until: Int };
export type Counter = Counting | Blocked;

const counting = (resetsAt: Int, failures: AttemptCount, pending: AttemptCount): Counting => ({ [counter]: true, kind: "Counting", resetsAt, failures, pending });
const blocked = (until: Int): Blocked => ({ [counter]: true, kind: "Blocked", until });

const currentOf = (found: Option<Counter>, rule: ThrottleRule, now: Int): Counter => {
  const restarted = (pending: AttemptCount) => counting(add(now, seconds(rule.window)), AttemptCount.none, pending);
  if (found.kind === "None") return restarted(AttemptCount.none);
  if (found.value.kind === "Blocked") return now < found.value.until ? found.value : restarted(AttemptCount.none);
  return now < found.value.resetsAt ? found.value : restarted(found.value.pending);
};

const kept = (remaining: Counting): Option<Counter> =>
  remaining.failures === AttemptCount.none && remaining.pending === AttemptCount.none ? none() : some(remaining);

const settled = (found: Option<Counter>, rule: ThrottleRule, now: Int, settle: (current: Counting) => Option<Counter>): Option<Counter> => {
  if (found.kind === "None") return found;
  const current = currentOf(found, rule, now);
  return current.kind === "Blocked" || current.pending === AttemptCount.none ? some(current) : settle(current);
};

export const Counter = {
  isLapsed: (current: Counter, now: Int) =>
    current.kind === "Blocked" ? now >= current.until : now >= current.resetsAt && current.pending === AttemptCount.none,
  reserve: (found: Option<Counter>, rule: ThrottleRule, now: Int): Result<Counting, ThrottleRefusal> => {
    const current = currentOf(found, rule, now);
    if (current.kind === "Blocked") return err({ kind: "Blocked", retryAfter: ThrottlePeriod.from(sub(current.until, now)) });
    if (AttemptCount.total(current.failures, current.pending) >= rule.limit) return err({ kind: "Busy", retryAfter: inProgressRetry });
    return ok(counting(current.resetsAt, current.failures, AttemptCount.next(current.pending)));
  },
  fail: (found: Option<Counter>, rule: ThrottleRule, now: Int): Option<Counter> =>
    settled(found, rule, now, ({ resetsAt, failures, pending }) => {
      const failed = AttemptCount.next(failures);
      return some(failed >= rule.limit ? blocked(add(now, seconds(rule.block))) : counting(resetsAt, failed, AttemptCount.previous(pending)));
    }),
  withdraw: (found: Option<Counter>, rule: ThrottleRule, now: Int): Option<Counter> =>
    settled(found, rule, now, ({ resetsAt, failures, pending }) => kept(counting(resetsAt, failures, AttemptCount.previous(pending)))),
  clear: (found: Option<Counter>, rule: ThrottleRule, now: Int): Option<Counter> => {
    if (found.kind === "None") return found;
    const current = currentOf(found, rule, now);
    return current.kind === "Blocked" ? none() : kept(counting(current.resetsAt, AttemptCount.none, AttemptCount.previous(current.pending)));
  },
};

export type CounterKey = Brand<string, "CounterKey">;
type CounterUnit = "UsernameAndSource" | "Source" | "Username" | "Registration";
const counterKey = (unit: CounterUnit, ...parts: readonly (Username | RequestSource)[]): CounterKey => JSON.stringify([unit, ...parts]) as CounterKey;
export const CounterKey = {
  usernameAndSource: (username: Username, source: RequestSource): CounterKey => counterKey("UsernameAndSource", username, source),
  source: (source: RequestSource): CounterKey => counterKey("Source", source),
  username: (username: Username): CounterKey => counterKey("Username", username),
  registration: (source: RequestSource): CounterKey => counterKey("Registration", source),
};

const throttle: unique symbol = Symbol("LoginThrottle");
export type LoginThrottle = { readonly [throttle]: true; readonly counters: ValueMap<CounterKey, Counter> };

const reservation: unique symbol = Symbol("LoginReservation");
export type LoginReservation = { readonly [reservation]: true; readonly pair: CounterKey; readonly source: CounterKey; readonly username: CounterKey };

export type LoginAttempted = { readonly throttle: LoginThrottle; readonly reservation: LoginReservation };

const throttleOf = (counters: ValueMap<CounterKey, Counter>): LoginThrottle => ({ [throttle]: true, counters });

const replaced = (counters: ValueMap<CounterKey, Counter>, key: CounterKey, next: Option<Counter>): ValueMap<CounterKey, Counter> => {
  if (next.kind === "Some") return counters.put(key, next.value);
  return counters.has(key) ? ValueMap.from([...counters].filter(([found]) => found !== key)) : counters;
};

type Transition = (found: Option<Counter>, rule: ThrottleRule, now: Int) => Option<Counter>;

const settle = ({ counters }: LoginThrottle, changes: readonly (readonly [CounterKey, ThrottleRule, Transition])[], now: Int): LoginThrottle =>
  throttleOf(changes.reduce((all, [key, rule, transition]) => replaced(all, key, transition(lookup(all, key), rule, now)), counters));

type Requested = readonly (readonly [CounterKey, ThrottleRule])[];

const reserveAll = ({ counters }: LoginThrottle, requested: Requested, now: Int): Result<LoginThrottle, ThrottleRefusal> => {
  const outcomes = requested.map(([key, rule]) => [key, Counter.reserve(lookup(counters, key), rule, now)] as const);
  const refusals = outcomes.flatMap(([, outcome]) => (outcome.kind === "Err" ? [outcome.value] : []));
  const [longest] = refusals.filter(({ kind }) => kind === "Blocked").toSorted((a, b) => b.retryAfter - a.retryAfter);
  const refusal = longest ?? refusals[0];
  if (refusal !== undefined) return err(refusal);
  return ok(throttleOf(outcomes.reduce((all, [key, outcome]) => (outcome.kind === "Ok" ? all.put(key, outcome.value) : all), counters)));
};

export const LoginThrottle = {
  empty: (): LoginThrottle => throttleOf(ValueMap.of()),
  reserveLogin: (
    current: LoginThrottle, policy: ThrottlePolicy, username: Username, source: RequestSource, now: Int,
  ): Result<LoginAttempted, ThrottleRefusal> => {
    const keys = {
      pair: CounterKey.usernameAndSource(username, source),
      source: CounterKey.source(source),
      username: CounterKey.username(username),
    };
    const taken = reserveAll(current, [[keys.pair, policy.usernameAndSource], [keys.source, policy.source], [keys.username, policy.username]], now);
    return taken.kind === "Ok" ? ok({ throttle: taken.value, reservation: { [reservation]: true, ...keys } }) : taken;
  },
  fail: (current: LoginThrottle, policy: ThrottlePolicy, { pair, source, username }: LoginReservation, now: Int): LoginThrottle =>
    settle(current, [[pair, policy.usernameAndSource, Counter.fail], [source, policy.source, Counter.fail], [username, policy.username, Counter.fail]], now),
  succeed: (current: LoginThrottle, policy: ThrottlePolicy, { pair, source, username }: LoginReservation, now: Int): LoginThrottle =>
    settle(current, [[pair, policy.usernameAndSource, Counter.clear], [source, policy.source, Counter.withdraw], [username, policy.username, Counter.withdraw]], now),
  reserveRegistration: (current: LoginThrottle, policy: ThrottlePolicy, source: RequestSource, now: Int): Result<LoginThrottle, ThrottleRefusal> => {
    const key = CounterKey.registration(source);
    const taken = reserveAll(current, [[key, policy.registration]], now);
    return taken.kind === "Ok" ? ok(settle(taken.value, [[key, policy.registration, Counter.fail]], now)) : taken;
  },
  discardLapsed: ({ counters }: LoginThrottle, now: Int): LoginThrottle =>
    throttleOf(ValueMap.from([...counters].filter(([, value]) => !Counter.isLapsed(value, now)))),
};
