import { add, durationType, err, int, none, ok, seconds, some, sub, ValueMap } from "../../../generated/typescript/runtime.ts";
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
  next: (count: AttemptCount): AttemptCount => (count + 1) as AttemptCount,
  total: (failures: AttemptCount, pending: readonly PendingReservation[]): AttemptCount => (failures + pending.length) as AttemptCount,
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

export type VerificationTimeout = Brand<number, "VerificationTimeout">;
export const VerificationTimeout = durationType<VerificationTimeout>("VerificationTimeout", { min: 1, max: 604_800 });

export type ThrottleRules = {
  readonly usernameAndSource: ThrottleRule;
  readonly source: ThrottleRule;
  readonly username: ThrottleRule;
  readonly registration: ThrottleRule;
};
export type ThrottlePolicy = ThrottleRules & { readonly verificationTimeout: VerificationTimeout };
export const ThrottlePolicy = {
  parse: (rules: ThrottleRules, timeoutSeconds: unknown): Result<ThrottlePolicy, InvalidThrottle> => {
    const timeout = VerificationTimeout.parse(timeoutSeconds);
    return timeout.kind === "Ok" && Object.values(rules).every((rule) => seconds(timeout.value) < seconds(rule.window))
      ? ok({ ...rules, verificationTimeout: timeout.value })
      : err("InvalidLoginThrottle");
  },
};

export type Deadline = Brand<number, "Deadline">;
export const Deadline = {
  after: (now: Int, timeout: VerificationTimeout): Deadline => add(now, seconds(timeout)) as number as Deadline,
  earlier: (a: Deadline, b: Deadline): Deadline => (a <= b ? a : b),
};

export type ReservationId = Brand<number, "ReservationId">;
export const ReservationId = {
  none: 0 as ReservationId,
  next: (id: ReservationId): ReservationId => (id + 1) as ReservationId,
};

export type PendingReservation = { readonly id: ReservationId; readonly expiresAt: Deadline };

export type ThrottleRefusal = { readonly kind: "Blocked" | "Busy"; readonly retryAfter: ThrottlePeriod };

const inProgressRetry = ThrottlePeriod.from(1);

type CounterUnit = keyof ThrottleRules;

const counter: unique symbol = Symbol("Counter");
export type Counting = {
  readonly [counter]: true;
  readonly kind: "Counting";
  readonly unit: CounterUnit;
  readonly resetsAt: Int;
  readonly failures: AttemptCount;
  readonly pending: readonly PendingReservation[];
};
export type Blocked = { readonly [counter]: true; readonly kind: "Blocked"; readonly unit: CounterUnit; readonly until: Int };
export type Counter = Counting | Blocked;

const counting = (unit: CounterUnit, resetsAt: Int, failures: AttemptCount, pending: readonly PendingReservation[]): Counting =>
  ({ [counter]: true, kind: "Counting", unit, resetsAt, failures, pending });
const blocked = (unit: CounterUnit, until: Int): Blocked => ({ [counter]: true, kind: "Blocked", unit, until });

const corrected = (current: Counter, policy: ThrottlePolicy, now: Int): Counter => {
  const { window, block } = policy[current.unit];
  const noLaterThan = (time: Int, period: ThrottlePeriod) => int(Math.min(time, add(now, seconds(period))));
  if (current.kind === "Blocked") return blocked(current.unit, noLaterThan(current.until, block));
  const latest = Deadline.after(now, policy.verificationTimeout);
  const pending = current.pending.map(({ id, expiresAt }) => ({ id, expiresAt: Deadline.earlier(expiresAt, latest) }));
  return counting(current.unit, noLaterThan(current.resetsAt, window), current.failures, pending);
};

const windowAt = (current: Counting, rule: ThrottleRule, time: Int): Counting =>
  time < current.resetsAt ? current : counting(current.unit, add(time, seconds(rule.window)), AttemptCount.none, current.pending);

const failedAt = (current: Counting, rule: ThrottleRule, time: Int): Counter => {
  const { unit, resetsAt, failures, pending } = windowAt(current, rule, time);
  const failed = AttemptCount.next(failures);
  return failed >= rule.limit ? blocked(unit, add(time, seconds(rule.block))) : counting(unit, resetsAt, failed, pending);
};

const expired = (current: Counting, rule: ThrottleRule, now: Int): Counter => {
  const due = current.pending.filter(({ expiresAt }) => expiresAt <= now);
  const waiting = current.pending.filter(({ expiresAt }) => expiresAt > now);
  return due.reduce<Counter>(
    (state, { expiresAt }) => (state.kind === "Blocked" ? state : failedAt(state, rule, int(expiresAt))),
    counting(current.unit, current.resetsAt, current.failures, waiting),
  );
};

const kept = (remaining: Counting): Option<Counter> =>
  remaining.failures === AttemptCount.none && remaining.pending.length === 0 ? none() : some(remaining);

type Settlement = (current: Counting, remaining: readonly PendingReservation[]) => Option<Counter>;

const settled = (found: Option<Counter>, policy: ThrottlePolicy, now: Int, id: ReservationId, settle: Settlement): Option<Counter> => {
  const live = Counter.advance(found, policy, now);
  if (live.kind === "None" || live.value.kind === "Blocked") return live;
  const remaining = live.value.pending.filter((each) => each.id !== id);
  return remaining.length === live.value.pending.length ? live : settle(live.value, remaining);
};

export const Counter = {
  advance: (found: Option<Counter>, policy: ThrottlePolicy, now: Int): Option<Counter> => {
    if (found.kind === "None") return found;
    const bounded = corrected(found.value, policy, now);
    const current = bounded.kind === "Counting" ? expired(bounded, policy[bounded.unit], now) : bounded;
    if (current.kind === "Blocked") return now < current.until ? some(current) : none();
    return kept(now < current.resetsAt ? current : counting(current.unit, current.resetsAt, AttemptCount.none, current.pending));
  },
  reserve: (
    found: Option<Counter>, unit: CounterUnit, policy: ThrottlePolicy, now: Int, id: ReservationId,
  ): Result<Counting, ThrottleRefusal> => {
    const live = Counter.advance(found, policy, now);
    if (live.kind === "Some" && live.value.kind === "Blocked") {
      return err({ kind: "Blocked", retryAfter: ThrottlePeriod.from(sub(live.value.until, now)) });
    }
    const rule = policy[unit];
    const base = live.kind === "Some" && live.value.kind === "Counting" ? live.value : counting(unit, now, AttemptCount.none, []);
    const { resetsAt, failures, pending } = windowAt(base, rule, now);
    if (AttemptCount.total(failures, pending) >= rule.limit) return err({ kind: "Busy", retryAfter: inProgressRetry });
    return ok(counting(unit, resetsAt, failures, [...pending, { id, expiresAt: Deadline.after(now, policy.verificationTimeout) }]));
  },
  fail: (found: Option<Counter>, policy: ThrottlePolicy, now: Int, id: ReservationId): Option<Counter> =>
    settled(found, policy, now, id, ({ unit, resetsAt, failures }, remaining) =>
      some(failedAt(counting(unit, resetsAt, failures, remaining), policy[unit], now))),
  withdraw: (found: Option<Counter>, policy: ThrottlePolicy, now: Int, id: ReservationId): Option<Counter> =>
    settled(found, policy, now, id, ({ unit, resetsAt, failures }, remaining) => kept(counting(unit, resetsAt, failures, remaining))),
  clear: (found: Option<Counter>, policy: ThrottlePolicy, now: Int, id: ReservationId): Option<Counter> => {
    const live = Counter.advance(found, policy, now);
    if (live.kind === "None" || live.value.kind === "Blocked") return none();
    const { unit, resetsAt, pending } = live.value;
    return kept(counting(unit, resetsAt, AttemptCount.none, pending.filter((each) => each.id !== id)));
  },
};

export type CounterKey = Brand<string, "CounterKey">;
const counterKey = (unit: CounterUnit, ...parts: readonly (Username | RequestSource)[]): CounterKey => JSON.stringify([unit, ...parts]) as CounterKey;
export const CounterKey = {
  usernameAndSource: (username: Username, source: RequestSource): CounterKey => counterKey("usernameAndSource", username, source),
  source: (source: RequestSource): CounterKey => counterKey("source", source),
  username: (username: Username): CounterKey => counterKey("username", username),
  registration: (source: RequestSource): CounterKey => counterKey("registration", source),
};

const throttle: unique symbol = Symbol("LoginThrottle");
export type LoginThrottle = { readonly [throttle]: true; readonly issued: ReservationId; readonly counters: ValueMap<CounterKey, Counter> };

const reservation: unique symbol = Symbol("LoginReservation");
export type LoginReservation = {
  readonly [reservation]: true;
  readonly id: ReservationId;
  readonly pair: CounterKey;
  readonly source: CounterKey;
  readonly username: CounterKey;
};

export type LoginAttempted = { readonly throttle: LoginThrottle; readonly reservation: LoginReservation };
export type LoginRefused = { readonly throttle: LoginThrottle; readonly refusal: ThrottleRefusal };

const throttleOf = (issued: ReservationId, counters: ValueMap<CounterKey, Counter>): LoginThrottle => ({ [throttle]: true, issued, counters });

const replaced = (counters: ValueMap<CounterKey, Counter>, key: CounterKey, next: Option<Counter>): ValueMap<CounterKey, Counter> => {
  if (next.kind === "Some") return counters.put(key, next.value);
  return counters.has(key) ? ValueMap.from([...counters].filter(([found]) => found !== key)) : counters;
};

type Transition = (found: Option<Counter>, policy: ThrottlePolicy, now: Int, id: ReservationId) => Option<Counter>;

const settle = (
  { issued, counters }: LoginThrottle, changes: readonly (readonly [CounterKey, Transition])[], policy: ThrottlePolicy, now: Int, id: ReservationId,
): LoginThrottle =>
  throttleOf(issued, changes.reduce((all, [key, transition]) => replaced(all, key, transition(lookup(all, key), policy, now, id)), counters));

type Requested = readonly (readonly [CounterKey, CounterUnit])[];
type Taken = { readonly throttle: LoginThrottle; readonly id: ReservationId };

const reserveAll = (
  { issued, counters }: LoginThrottle, requested: Requested, policy: ThrottlePolicy, now: Int,
): Result<Taken, LoginRefused> => {
  const advanced = requested.reduce((all, [key]) => replaced(all, key, Counter.advance(lookup(all, key), policy, now)), counters);
  const id = ReservationId.next(issued);
  const outcomes = requested.map(([key, unit]) => [key, Counter.reserve(lookup(advanced, key), unit, policy, now, id)] as const);
  const refusals = outcomes.flatMap(([, outcome]) => (outcome.kind === "Err" ? [outcome.value] : []));
  const [longest] = refusals.filter(({ kind }) => kind === "Blocked").toSorted((a, b) => b.retryAfter - a.retryAfter);
  const refusal = longest ?? refusals[0];
  if (refusal !== undefined) return err({ throttle: throttleOf(issued, advanced), refusal });
  const updated = outcomes.reduce((all, [key, outcome]) => (outcome.kind === "Ok" ? all.put(key, outcome.value) : all), advanced);
  return ok({ throttle: throttleOf(id, updated), id });
};

export const LoginThrottle = {
  empty: (): LoginThrottle => throttleOf(ReservationId.none, ValueMap.of()),
  reserveLogin: (
    current: LoginThrottle, policy: ThrottlePolicy, username: Username, source: RequestSource, now: Int,
  ): Result<LoginAttempted, LoginRefused> => {
    const keys = {
      pair: CounterKey.usernameAndSource(username, source),
      source: CounterKey.source(source),
      username: CounterKey.username(username),
    };
    const taken = reserveAll(current, [[keys.pair, "usernameAndSource"], [keys.source, "source"], [keys.username, "username"]], policy, now);
    return taken.kind === "Ok"
      ? ok({ throttle: taken.value.throttle, reservation: { [reservation]: true, id: taken.value.id, ...keys } })
      : taken;
  },
  fail: (current: LoginThrottle, policy: ThrottlePolicy, { id, pair, source, username }: LoginReservation, now: Int): LoginThrottle =>
    settle(current, [[pair, Counter.fail], [source, Counter.fail], [username, Counter.fail]], policy, now, id),
  succeed: (current: LoginThrottle, policy: ThrottlePolicy, { id, pair, source, username }: LoginReservation, now: Int): LoginThrottle =>
    settle(current, [[pair, Counter.clear], [source, Counter.withdraw], [username, Counter.withdraw]], policy, now, id),
  reserveRegistration: (current: LoginThrottle, policy: ThrottlePolicy, source: RequestSource, now: Int): Result<LoginThrottle, LoginRefused> => {
    const key = CounterKey.registration(source);
    const taken = reserveAll(current, [[key, "registration"]], policy, now);
    return taken.kind === "Ok" ? ok(settle(taken.value.throttle, [[key, Counter.fail]], policy, now, taken.value.id)) : taken;
  },
  discardLapsed: ({ issued, counters }: LoginThrottle, policy: ThrottlePolicy, now: Int): LoginThrottle =>
    throttleOf(issued, ValueMap.from([...counters].flatMap(([key, value]) => {
      const next = Counter.advance(some(value), policy, now);
      return next.kind === "Some" ? [[key, next.value] as const] : [];
    }))),
};
