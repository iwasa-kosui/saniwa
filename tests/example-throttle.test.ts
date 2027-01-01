import { scrypt } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { defaultLoginThrottle, createProviderConfig } from "../examples/typescript-op/config.ts";
import type { LoginThrottleSettings, RegisteredClient } from "../examples/typescript-op/config.ts";
import { createOpenIdProvider } from "../examples/typescript-op/demo.ts";
import type { User } from "../examples/typescript-op/demo.ts";
import { AttemptId, LoginReservation, LoginThrottle, ThrottleEntry, ThrottleKey, ThrottlePolicy } from "../examples/typescript-op/domain/login-throttle.ts";
import type { AttemptHistory, ThrottleEntries, ThrottleRefusal } from "../examples/typescript-op/domain/login-throttle.ts";
import { RequestSource } from "../examples/typescript-op/domain/request-source.ts";
import { TransportSecurity } from "../examples/typescript-op/domain/response-protection.ts";
import { examinedAtOnce } from "../examples/typescript-op/execution/sweep.ts";
import { createThrottleOperations } from "../examples/typescript-op/execution/throttle.ts";
import { Password, Username } from "../examples/typescript-op/host/accounts.ts";
import { generateSigningKey } from "../examples/typescript-op/host/keys.ts";
import { systemRandom } from "../examples/typescript-op/host/random.ts";
import { createMemoryStore } from "../examples/typescript-op/store/memory.ts";
import { createMemoryThrottleStore } from "../examples/typescript-op/store/throttle.ts";
import type { ThrottleStore } from "../examples/typescript-op/store/throttle.ts";
import { equals, err, int, none, ok, ValueMap, ValueSet } from "../generated/typescript/runtime.ts";
import type { Int, Result } from "../generated/typescript/runtime.ts";
import { AccountId, ClientAuthentication, ClientId, ClientRegistration, RedirectUri, Scope, ServerUri } from "../generated/typescript/session.ts";
import { callback, clientName, createAuthorization, createBrowser, createProvider, issuer, locationOf, loopback, pageOf, password } from "./support/example-op.ts";
import type { Browser, Page, Provider } from "./support/example-op.ts";
import { seedOf } from "./support/seed.ts";
import { observeThrottleStore } from "./support/throttle-store.ts";

vi.mock("node:crypto", async (importOriginal) => {
  const original = await importOriginal<typeof import("node:crypto")>();
  return { ...original, scrypt: vi.fn(original.scrypt) };
});

const wrong = "wrong horse battery";
const failed = "ユーザー名またはパスワードが正しくありません。";
const tooManyLogins = "ログインの試行回数が上限に達しました。しばらく時間をおいてから、もう一度操作してください。";
const tooManyRegistrations = "アカウント登録の試行回数が上限に達しました。しばらく時間をおいてから、もう一度操作してください。";
const inProgress = "ほかのログインを処理しています。しばらくしてから、もう一度操作してください。";

const settings = (overrides: Partial<LoginThrottleSettings>): LoginThrottleSettings => ({ ...defaultLoginThrottle, ...overrides });
const source = (address: string) => RequestSource.from(address);

const visitorAt = async (provider: Provider, address = "192.0.2.1", overrides: Readonly<Record<string, string>> = {}) => {
  const browser = createBrowser(provider, new Map(), source(address));
  const page = await pageOf(await browser.open(createAuthorization("public", overrides).parameters));
  return {
    page,
    logIn: async (username = "alice", secret = wrong) => pageOf(await browser.submit(page, "login", { username, password: secret })),
    register: async (username: string, secret = password) => pageOf(await browser.submit(page, "register", { username, password: secret })),
  };
};

const times = async (count: number, run: () => Promise<Page>): Promise<readonly Page[]> => {
  const pages: Page[] = [];
  for (let i = 0; i < count; i += 1) pages.push(await run());
  return pages;
};

const answerOf = ({ status, title, notice, headers }: Page) => [status, title, notice, headers.get("retry-after")];
const refusedFor = (seconds: number) => [429, "ログイン", tooManyLogins, String(seconds)];
const rejected = [200, "ログイン", failed, null];

type Saved = ValueMap<ThrottleKey, AttemptHistory>;
const nothingSaved: Saved = ValueMap.of();
const recordsIn = (saved: Saved, key: ThrottleKey): AttemptHistory => (saved.has(key) ? saved.get(key) : []);
const kindsIn = (saved: Saved, key: ThrottleKey) => recordsIn(saved, key).map(({ kind }) => kind);
const entriesIn = (saved: Saved, keys: readonly ThrottleKey[]): ThrottleEntries => keys.map((key) => ThrottleEntry.of(key, recordsIn(saved, key)));
const written = (saved: Saved, entries: ThrottleEntries): Saved =>
  ValueMap.from([
    ...[...saved].filter(([key]) => !entries.some((entry) => equals(entry.key, key))),
    ...entries.filter(({ history }) => history.length > 0).map(({ key, history }) => [key, history] as const),
  ]);

let issued = 0;
const nextId = () => AttemptId.from(`attempt-${(issued += 1)}`);

type Reserved = Result<
  { readonly saved: Saved; readonly reservation: LoginReservation }, { readonly saved: Saved; readonly refusal: ThrottleRefusal }
>;
const reserveLogin = (saved: Saved, rules: ThrottlePolicy, username: Username, from: RequestSource, now: Int): Reserved => {
  const reservation = LoginReservation.of(nextId(), username, from);
  const decided = LoginThrottle.reserveLogin(entriesIn(saved, LoginReservation.keys(reservation)), rules, reservation.id, now);
  return decided.kind === "Ok"
    ? ok({ saved: written(saved, decided.value), reservation })
    : err({ saved: written(saved, decided.value.entries), refusal: decided.value.refusal });
};
const settledBy = (transition: typeof LoginThrottle.fail) =>
  (saved: Saved, rules: ThrottlePolicy, reservation: LoginReservation, now: Int): Saved =>
    written(saved, transition(entriesIn(saved, LoginReservation.keys(reservation)), rules, reservation.id, now));
const failLogin = settledBy(LoginThrottle.fail);
const succeedLogin = settledBy(LoginThrottle.succeed);
const discardedAt = (saved: Saved, rules: ThrottlePolicy, now: Int): Saved =>
  written(saved, [...saved].map(([key, history]) => LoginThrottle.discardLapsed(ThrottleEntry.of(key, history), rules, now)));

const keysFor = (username = "alice", address = "192.0.2.1") => {
  const here = source(address);
  const name = Username.from(username);
  return [ThrottleKey.usernameAndSource(name, here), ThrottleKey.source(here), ThrottleKey.username(name)] as const;
};
const kindsOf = (provider: Provider) => keysFor().map((key) => provider.throttle.history(key).map(({ kind }) => kind));
const failures = (count: number) => Array.from({ length: count }, () => "Failed");
const verifications = (count: number) => Array.from({ length: count }, () => "Verifying");
const busy = [429, "ログイン", inProgress, "1"];

describe("送信元の単位", () => {
  it.each([
    ["192.0.2.1", "192.0.2.1"],
    ["::ffff:192.0.2.1", "192.0.2.1"],
    ["::FFFF:c000:201", "192.0.2.1"],
    ["2001:db8:1:2:3:4:5:6", "2001:db8:1:2::/64"],
    ["2001:0DB8:0001:0002::", "2001:db8:1:2::/64"],
    ["2001:db8::1", "2001:db8:0:0::/64"],
    ["fe80::1%en0", "fe80:0:0:0::/64"],
    ["::1", "0:0:0:0::/64"],
    ["64:ff9b::192.0.2.1", "192.0.2.1"],
    ["64:FF9B::c000:201", "192.0.2.1"],
    ["64:ff9b::1:c000:201", "64:ff9b:0:0::/64"],
    ["64:ff9b:1::c000:201", "64:ff9b:1:0::/64"],
  ])("%s は %s として数える", (address, expected) => {
    expect(RequestSource.parse(address)).toEqual({ kind: "Ok", value: expected });
  });

  it.each([undefined, "", "localhost", "192.0.2.256", "2001:db8::/64"])("アドレスでない値を拒否する: %s", (address) => {
    expect(RequestSource.parse(address)).toEqual({ kind: "Err", value: "NotAnAddress" });
  });
});

describe("試行の記録", () => {
  const policyOf = (overrides: Partial<LoginThrottleSettings> = {}) => {
    const parsed = ThrottlePolicy.parse(settings(overrides));
    if (parsed.kind === "Err") throw new Error(parsed.value);
    return parsed.value;
  };
  const policy = policyOf();
  const alice = Username.from("alice");
  const here = source("192.0.2.1");
  const keys = keysFor();
  const [pair, bySource, byUsername] = keys;
  const start = int(1000);

  const attempt = (current: Saved, now: Int = start, rules: ThrottlePolicy = policy) => reserveLogin(current, rules, alice, here, now);
  const refusalAt = (current: Saved, now: Int = start, rules: ThrottlePolicy = policy) => {
    const attempted = attempt(current, now, rules);
    return attempted.kind === "Err" ? attempted.value.refusal : "Ok";
  };
  const reserve = (current: Saved, now: Int = start, rules: ThrottlePolicy = policy) => {
    const attempted = attempt(current, now, rules);
    if (attempted.kind === "Err") throw new Error(attempted.value.refusal.kind);
    return attempted.value;
  };
  const reservedAt = (times: readonly number[], rules: ThrottlePolicy = policy) => {
    let throttle = nothingSaved;
    const reservations: LoginReservation[] = [];
    for (const time of times) {
      const attempted = reserve(throttle, int(time), rules);
      throttle = attempted.saved;
      reservations.push(attempted.reservation);
    }
    return { throttle, reservations };
  };
  const reserved = (count: number) => reservedAt(Array.from({ length: count }, () => 1000));
  const failedAt = (times: readonly number[], rules: ThrottlePolicy = policy) => {
    const { throttle, reservations } = reservedAt(times, rules);
    return reservations.reduce((current, each) => failLogin(current, rules, each, int(Math.max(...times))), throttle);
  };
  const pick = (reservations: readonly LoginReservation[], index = 0): LoginReservation => {
    const found = reservations[index];
    if (found === undefined) throw new Error("予約がありません");
    return found;
  };
  const sweptAt = (current: Saved, now: number) => discardedAt(current, policy, int(now));

  it("既定値は、組が15分で5回、送信元が15分で30回、ユーザー名が1時間で100回、新規登録が1時間で10回、認可リクエストが10分で300回である", () => {
    const configured = createProviderConfig(ServerUri.from(issuer), [], TransportSecurity.NotSent, int(0));
    expect(configured.kind === "Ok" ? configured.value.loginThrottle : configured).toEqual({
      usernameAndSource: { limit: 5, window: 900 },
      source: { limit: 30, window: 900 },
      username: { limit: 100, window: 3600 },
      registration: { limit: 10, window: 3600 },
      authorization: { limit: 300, window: 600 },
    });
  });

  it("照合中の記録を足して上限になる場合は、記録を増やさず Busy で断る", () => {
    const { throttle } = reserved(5);
    expect(keys.map((key) => kindsIn(throttle, key))).toEqual([verifications(5), verifications(5), verifications(5)]);
    const refused = attempt(throttle);
    expect(refused.kind === "Err" ? refused.value.refusal : "Ok").toEqual({ kind: "Busy", retryAfter: 1 });
    expect(keys.map((key) => recordsIn(refused.value.saved, key))).toEqual(keys.map((key) => recordsIn(throttle, key)));
  });

  it("失敗は試行の時刻で記録し、古い試行が期間の外に出るたびに1回ずつ受け付ける", () => {
    const { throttle, reservations } = reservedAt([1000, 1100, 1200, 1300, 1400]);
    const failed = reservations.reduce((current, each) => failLogin(current, policy, each, int(1500)), throttle);
    expect(recordsIn(failed, pair).map(({ kind, at }) => [kind, at])).toEqual([1000, 1100, 1200, 1300, 1400].map((at) => ["Failed", at]));
    expect(refusalAt(failed, int(1500))).toEqual({ kind: "LimitReached", retryAfter: 400 });
    const next = reserve(failed, int(1900));
    const again = failLogin(next.saved, policy, next.reservation, int(1900));
    expect(refusalAt(again, int(1900))).toEqual({ kind: "LimitReached", retryAfter: 100 });
    expect(refusalAt(again, int(2000))).toBe("Ok");
  });

  it("時間の区切りの前後に試行を集中させても、どの15分間にも5回を超えて受け付けない", () => {
    const times = [1000, 1899, 1899, 1899, 1899, 1899, 1900, 1900, 1900, 1900, 1900];
    let throttle = nothingSaved;
    const accepted: number[] = [];
    for (const time of times) {
      const attempted = attempt(throttle, int(time));
      throttle = attempted.value.saved;
      if (attempted.kind === "Ok") {
        accepted.push(time);
        throttle = failLogin(throttle, policy, attempted.value.reservation, int(time));
      }
    }
    expect(accepted).toEqual([1000, 1899, 1899, 1899, 1899, 1900]);
    expect(refusalAt(throttle, int(1900))).toEqual({ kind: "LimitReached", retryAfter: 899 });
  });

  it("成功すると、組の失敗の記録を消して照合中の記録を残し、送信元とユーザー名は自分の記録だけを消す", () => {
    const { throttle, reservations } = reserved(4);
    const failed = failLogin(throttle, policy, pick(reservations), start);
    const succeeded = succeedLogin(failed, policy, pick(reservations, 1), start);
    expect(recordsIn(succeeded, pair).map(({ id }) => id)).toEqual([pick(reservations, 2).id, pick(reservations, 3).id]);
    expect([kindsIn(succeeded, bySource), kindsIn(succeeded, byUsername)]).toEqual(
      Array.from({ length: 2 }, () => ["Failed", "Verifying", "Verifying"]),
    );
  });

  it("ほかに記録が無いキーは、試行が成功すると記録が空になる", () => {
    const reservation = LoginReservation.of(nextId(), alice, here);
    const admitted = LoginThrottle.reserveLogin(entriesIn(nothingSaved, keys), policy, reservation.id, start);
    if (admitted.kind === "Err") throw new Error(admitted.value.refusal.kind);
    expect(LoginThrottle.succeed(admitted.value, policy, reservation.id, start).map(({ history }) => history)).toEqual([[], [], []]);
  });

  it("自分の記録がもう無いキーは、照合の結果で変更しない", () => {
    const old = reserve(nothingSaved);
    const next = reserve(old.saved, int(1100));
    const failed = failLogin(next.saved, policy, next.reservation, int(1100));
    for (const transition of [failLogin, succeedLogin]) {
      const late = transition(failed, policy, old.reservation, int(1900));
      expect(recordsIn(late, pair).map(({ id, kind }) => [id, kind])).toEqual([[next.reservation.id, "Failed"]]);
      expect(recordsIn(late, bySource).map(({ id }) => id)).toEqual([next.reservation.id]);
    }
    const emptied = succeedLogin(old.saved, policy, old.reservation, start);
    expect([...failLogin(emptied, policy, old.reservation, start)]).toEqual([]);
  });

  it("照合中の記録を足して上限になる場合でも、30秒を過ぎた照合中の記録は失敗とみなして案内する", () => {
    const { throttle } = reserved(5);
    expect(refusalAt(throttle, int(1029))).toEqual({ kind: "Busy", retryAfter: 1 });
    expect(refusalAt(throttle, int(1030))).toEqual({ kind: "LimitReached", retryAfter: 870 });
    expect(refusalAt(throttle, int(1899))).toEqual({ kind: "LimitReached", retryAfter: 1 });
    expect(refusalAt(throttle, int(1900))).toBe("Ok");
  });

  it("複数のキーで断る場合は、最も長い待ち時間を返し、1つでも失敗だけで上限なら上限の案内にする", () => {
    const rules = policyOf({
      usernameAndSource: { attempts: 2, windowSeconds: 900 },
      source: { attempts: 2, windowSeconds: 600 },
      username: { attempts: 2, windowSeconds: 3600 },
    });
    expect(refusalAt(failedAt([1000, 1000], rules), start, rules)).toEqual({ kind: "LimitReached", retryAfter: 3600 });
    const { throttle, reservations } = reservedAt([1000, 1000], rules);
    const mixed = reservations.reduce((current, each) => failLogin(current, rules, each, start), throttle);
    const otherSource = reserveLogin(mixed, rules, Username.from("bob"), here, start);
    expect(otherSource.kind === "Err" ? otherSource.value.refusal : "Ok").toEqual({ kind: "LimitReached", retryAfter: 600 });
  });

  it("上限を下げた設定では、超過した数の記録が期間の外に出るまでの時間を返す", () => {
    const saved = failedAt([1000, 1010, 1020, 1030, 1040]);
    const lowered = policyOf({ usernameAndSource: { attempts: 2, windowSeconds: 900 } });
    expect(refusalAt(saved, int(1040), lowered)).toEqual({ kind: "LimitReached", retryAfter: 890 });
    expect(refusalAt(saved, int(1929), lowered)).toEqual({ kind: "LimitReached", retryAfter: 1 });
    expect(refusalAt(saved, int(1930), lowered)).toBe("Ok");
  });

  it("定期的な削除は、期間を過ぎた記録と、記録が無くなったキーを削除する", () => {
    const throttle = failedAt([1000, 1100]);
    expect(recordsIn(sweptAt(throttle, 1899), pair)).toHaveLength(2);
    expect(recordsIn(sweptAt(throttle, 1900), pair).map(({ at }) => at)).toEqual([1100]);
    expect([...sweptAt(throttle, 2000)].map(([key]) => key)).toEqual([byUsername]);
    expect([...sweptAt(throttle, 4700)]).toEqual([]);
  });

  it("時計が戻ると、後の時刻の記録を現在の時刻に補正し、断った場合も保存する", () => {
    const blocked = failedAt([1000, 1000, 1000, 1000, 1000]);
    const refused = attempt(blocked, int(500));
    if (refused.kind === "Ok") throw new Error("断られていません");
    expect(refused.value.refusal).toEqual({ kind: "LimitReached", retryAfter: 900 });
    expect(recordsIn(refused.value.saved, pair).map(({ at }) => at)).toEqual([500, 500, 500, 500, 500]);
    expect(refusalAt(refused.value.saved, int(1400))).toBe("Ok");
  });
});

describe("乱数で作った操作の列", () => {
  const generatorOf = (seed: number) => {
    let state = seed >>> 0;
    return (below: number): number => {
      state = (state + 0x6d2b79f5) >>> 0;
      let x = Math.imul(state ^ (state >>> 15), state | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return Math.floor((((x ^ (x >>> 14)) >>> 0) / 4294967296) * below);
    };
  };
  const usernames = [Username.from("alice"), Username.from("bob")];
  const sources = [source("192.0.2.1"), source("192.0.2.2")];
  const pick = <T>(below: (n: number) => number, items: readonly T[]): T => {
    const found = items[below(items.length)];
    if (found === undefined) throw new Error("候補がありません");
    return found;
  };
  const policyFrom = (below: (n: number) => number) => {
    const rule = () => ({ attempts: 1 + below(4), windowSeconds: 20 + below(60) });
    const parsed = ThrottlePolicy.parse({
      usernameAndSource: rule(), source: rule(), username: rule(), registration: rule(), authorization: { attempts: 1, windowSeconds: 20 },
    });
    if (parsed.kind === "Err") throw new Error(parsed.value);
    return parsed.value;
  };

  type Logged = {
    readonly username: Username;
    readonly from: RequestSource;
    readonly at: number;
    readonly outcome: "verifying" | "failed" | "succeeded";
    readonly cleared: boolean;
  };
  type Unit = "usernameAndSource" | "source" | "username";
  const units: readonly Unit[] = ["usernameAndSource", "source", "username"];
  const matches: Readonly<Record<Unit, (a: Logged, username: Username, from: RequestSource) => boolean>> = {
    usernameAndSource: (a, username, from) => a.username === username && a.from === from && !a.cleared,
    source: (a, _username, from) => a.from === from,
    username: (a, username) => a.username === username,
  };
  const countedIn = (log: readonly Logged[], unit: Unit, username: Username, from: RequestSource, after: number, until: number) =>
    log.filter((a) => a.outcome !== "succeeded" && a.at > after && a.at <= until && matches[unit](a, username, from));

  const expectedFor = (log: readonly Logged[], policy: ThrottlePolicy, username: Username, from: RequestSource, now: number) => {
    const full = units.flatMap((unit) => {
      const { limit, window } = policy[unit];
      const counted = countedIn(log, unit, username, from, now - window, now);
      const times = counted.map(({ at }) => at).toSorted((a, b) => a - b);
      const wait = (times[times.length - limit] ?? Number.NaN) + window - now;
      const byFailures = counted.filter(({ outcome, at }) => outcome === "failed" || now - at >= 30).length >= limit;
      return times.length >= limit ? [{ wait, byFailures }] : [];
    });
    if (full.length === 0) return "Ok";
    return full.some(({ byFailures }) => byFailures)
      ? { kind: "LimitReached", retryAfter: Math.max(...full.map(({ wait }) => wait)) }
      : { kind: "Busy", retryAfter: 1 };
  };

  const compare = (seed: number, seen: Set<string>) => {
    const below = generatorOf(seed);
    const policy = policyFrom(below);
    let now = 1_000_000;
    let throttle = nothingSaved;
    let log: readonly Logged[] = [];
    let open: readonly { readonly index: number; readonly reservation: LoginReservation }[] = [];

    for (let step = 0; step < 300; step += 1) {
      const operation = below(7);
      if (operation <= 2) {
        const [username, from] = [pick(below, usernames), pick(below, sources)];
        const expected = expectedFor(log, policy, username, from, now);
        const attempted = reserveLogin(throttle, policy, username, from, int(now));
        throttle = attempted.value.saved;
        expect(attempted.kind === "Ok" ? "Ok" : attempted.value.refusal).toEqual(expected);
        seen.add(attempted.kind === "Ok" ? "Ok" : attempted.value.refusal.kind);
        if (attempted.kind === "Ok") {
          open = [...open, { index: log.length, reservation: attempted.value.reservation }];
          log = [...log, { username, from, at: now, outcome: "verifying", cleared: false }];
        } else if (attempted.value.refusal.kind === "LimitReached") {
          const until = now + attempted.value.refusal.retryAfter;
          expect(reserveLogin(throttle, policy, username, from, int(until - 1)).kind).toBe("Err");
          expect(reserveLogin(throttle, policy, username, from, int(until)).kind).toBe("Ok");
        }
      } else if ((operation === 3 || operation === 4) && open.length > 0) {
        const succeeds = operation === 3 && below(2) === 0;
        const chosen = pick(below, open);
        open = open.filter((each) => each !== chosen);
        throttle = (succeeds ? succeedLogin : failLogin)(throttle, policy, chosen.reservation, int(now));
        const own = log[chosen.index];
        if (own === undefined) throw new Error("記録がありません");
        const clears = succeeds && own.at > now - policy.usernameAndSource.window;
        log = log.map((each, index): Logged => {
          if (index === chosen.index) return { ...each, outcome: succeeds ? "succeeded" : "failed" };
          return clears && each.outcome === "failed" && each.username === own.username && each.from === own.from
            ? { ...each, cleared: true }
            : each;
        });
      } else if (operation === 5) {
        now += below(below(6) === 0 ? 60 : 4);
      } else {
        throttle = discardedAt(throttle, policy, int(now));
      }
    }

    for (const { at } of log) {
      for (const username of usernames) {
        for (const from of sources) {
          for (const unit of units) {
            const { limit, window } = policy[unit];
            expect(countedIn(log, unit, username, from, at - window, at).length).toBeLessThanOrEqual(limit);
          }
        }
      }
    }
  };

  it("時刻が戻らなければ、素朴な総当たりの計算と一致し、どの期間にも上限を超えて照合しない", () => {
    const seen = new Set<string>();
    for (let index = 0; index < 40; index += 1) compare(seedOf("operation", `login-throttle:${index}`), seen);
    expect([...seen].toSorted()).toEqual(["Busy", "LimitReached", "Ok"]);
  });

  const moveClock = (seed: number) => {
    const below = generatorOf(seed);
    const policy = policyFrom(below);
    const longest = Math.max(...Object.values(policy).map(({ window }) => window));
    let now = 1_000_000;
    let throttle = nothingSaved;
    let open: readonly LoginReservation[] = [];

    for (let step = 0; step < 300; step += 1) {
      const operation = below(6);
      if (operation <= 2) {
        const attempted = reserveLogin(throttle, policy, pick(below, usernames), pick(below, sources), int(now));
        throttle = attempted.value.saved;
        if (attempted.kind === "Ok") open = [...open, attempted.value.reservation];
        else expect(attempted.value.refusal.retryAfter).toBeLessThanOrEqual(longest);
      } else if (operation === 3 && open.length > 0) {
        const chosen = pick(below, open);
        open = open.filter((each) => each !== chosen);
        throttle = (below(2) === 0 ? succeedLogin : failLogin)(throttle, policy, chosen, int(now));
      } else if (operation === 4) {
        now += below(3) === 0 ? -below(below(3) === 0 ? 100_000 : 10) : below(below(5) === 0 ? 100_000 : 4);
      } else {
        throttle = discardedAt(throttle, policy, int(now));
      }

      for (const [{ unit }, history] of discardedAt(throttle, policy, int(now))) {
        const { limit, window } = policy[unit];
        const times = history.map(({ at }) => at);
        expect(times.length).toBeLessThanOrEqual(limit);
        expect(times).toEqual(times.toSorted((a, b) => a - b));
        expect(times.every((at) => at <= now && at > now - window)).toBe(true);
      }
    }

    const swept = discardedAt(throttle, policy, int(now));
    for (const username of usernames) {
      for (const from of sources) {
        expect(reserveLogin(swept, policy, username, from, int(now + longest)).kind).toBe("Ok");
      }
    }
  };

  it("時計が進み、戻っても、記録は上限と期間を超えず、期間が過ぎれば受け付ける", () => {
    for (let index = 0; index < 40; index += 1) moveClock(seedOf("operation", `login-throttle-clock:${index}`));
  });
});

describe("試行の記録の保存先", () => {
  const configured = createProviderConfig(ServerUri.from(issuer), [], TransportSecurity.NotSent, int(0));
  if (configured.kind === "Err") throw new Error(configured.value);
  const policy = configured.value.loginThrottle;
  const start = 1_800_000_000;
  const addressOf = (index: number) => source(`10.${index >> 16}.${(index >> 8) & 255}.${index & 255}`);
  const operationsOn = (store: ThrottleStore, now: () => Int = () => int(start)) => createThrottleOperations(policy, store, now, nextId);

  const register = (store: ThrottleStore, index: number) => operationsOn(store).reserveRegistration(addressOf(index));
  const keptKeysIn = (store: ThrottleStore, limit: number) => {
    const subjects: string[] = [];
    store.discard(limit, (entry) => {
      subjects.push(entry.key.subject);
      return entry;
    });
    return subjects;
  };

  it("記録が空になったキーは、保存先から削除する", () => {
    const store = createMemoryThrottleStore();
    const operations = operationsOn(store);
    const reserved = operations.reserveLogin(Username.from("alice"), source("192.0.2.1"));
    if (reserved.kind === "Err") throw new Error(reserved.value.kind);
    expect(keptKeysIn(store, 10)).toHaveLength(3);
    operations.succeed(reserved.value);
    expect(keptKeysIn(store, 10)).toEqual([]);
  });

  it("定期的な削除は、1回に指定の件数のキーを調べ、繰り返すとすべてのキーを調べる", () => {
    const store = createMemoryThrottleStore();
    for (let index = 0; index < 25; index += 1) register(store, index);
    const examined = [keptKeysIn(store, 10), keptKeysIn(store, 10), keptKeysIn(store, 10)];
    expect(examined.map(({ length }) => length)).toEqual([10, 10, 10]);
    expect(new Set(examined.flat()).size).toBe(25);
    expect(new Set(keptKeysIn(store, 100))).toEqual(new Set(examined.flat()));
  });

  it("新しいキーが削除の件数以上に増え続けても、調べたキーを後の回で再び調べる", () => {
    const store = createMemoryThrottleStore();
    register(store, 0);
    let seen = 0;
    for (let round = 0; round < 40; round += 1) {
      register(store, 2 * round + 1);
      register(store, 2 * round + 2);
      seen += keptKeysIn(store, 2).filter((subject) => subject === ThrottleKey.registration(addressOf(0)).subject).length;
    }
    expect(seen).toBeGreaterThan(1);
  });

  it("期間の長いキーの記録が先に残っていても、期間を過ぎたほかの記録を削除する", () => {
    const observed = observeThrottleStore();
    for (let index = 0; index < 5; index += 1) register(observed.store, index);
    const operations = operationsOn(observed.store);
    for (let index = 0; index < 5; index += 1) operations.reserveLogin(Username.from(`user-${index}`), addressOf(index));
    const later = int(start + 900);
    for (let round = 0; round < 10; round += 1) {
      observed.store.discard(2, (entry) => LoginThrottle.discardLapsed(entry, policy, later));
    }
    expect(observed.entries().map(({ key }) => key.unit).toSorted()).toEqual(
      ["registration", "username"].flatMap((unit) => Array.from({ length: 5 }, () => unit)),
    );
  });

  it("1回の操作で読み書きするキーと、1回の削除で調べるキーの数は、保存したキーの総数が増えても変わらない", () => {
    const provider = createProvider(["alice"]);
    const { store } = provider.throttle;
    const others = 2 * examinedAtOnce + 500;
    for (let index = 0; index < others; index += 1) register(store, index);
    expect(provider.throttle.entries()).toHaveLength(others);

    const operations = operationsOn(store);
    const transactedBy = (run: () => void) => {
      const before = provider.throttle.transacted().length;
      run();
      return provider.throttle.transacted().slice(before);
    };
    const login = () => operations.reserveLogin(Username.from("alice"), source("192.0.2.1"));
    const reserved = () => {
      const found = login();
      if (found.kind === "Err") throw new Error(found.value.kind);
      return found.value;
    };
    const three = [{ read: 3, written: 3 }];
    let reservation = reserved();
    expect(transactedBy(() => operations.fail(reservation))).toEqual(three);
    expect(transactedBy(() => { reservation = reserved(); })).toEqual(three);
    expect(transactedBy(() => operations.succeed(reservation))).toEqual(three);
    for (let i = 0; i < 5; i += 1) login();
    expect(transactedBy(() => expect(login().kind).toBe("Err"))).toEqual(three);
    expect(transactedBy(() => operations.reserveRegistration(source("192.0.2.1")))).toEqual([{ read: 1, written: 1 }]);

    provider.sweep();
    expect(provider.throttle.examined()).toBe(examinedAtOnce);
  });
});

describe("時計の進みと戻り", () => {
  const loggedIn = async (provider: Provider) => (await (await visitorAt(provider)).logIn("alice", password)).title;

  it("時計が1日進んだ状態で定期的な削除が実行されても、時刻が戻った後の待ち時間は15分で終わる", async () => {
    const provider = createProvider(["alice"]);
    provider.advance(86_400);
    provider.sweep();
    provider.advance(-86_400);
    const visitor = await visitorAt(provider);
    await times(5, () => visitor.logIn());
    expect(answerOf(await visitor.logIn("alice", password))).toEqual(refusedFor(900));
    provider.advance(900);
    expect(await loggedIn(provider)).toBe("情報提供の同意");
  });

  it("時計が進んでいる間の失敗は、時刻が戻った後に期間を超えて数えない", async () => {
    const provider = createProvider(["alice"]);
    provider.advance(86_400);
    const visitor = await visitorAt(provider);
    await times(5, () => visitor.logIn());
    provider.advance(-86_400);
    expect(answerOf(await visitor.logIn("alice", password))).toEqual(refusedFor(900));
    provider.advance(900);
    expect(await loggedIn(provider)).toBe("情報提供の同意");
  });

  it("期間が604,800秒で時計が1秒戻っても、429 を返す", async () => {
    const week = { attempts: 1, windowSeconds: 604_800 };
    const provider = createProvider(["alice"], undefined, settings({ usernameAndSource: week }));
    const visitor = await visitorAt(provider);
    provider.advance(10);
    await visitor.logIn();
    provider.advance(-1);
    expect(answerOf(await visitor.logIn("alice", password))).toEqual(refusedFor(604_800));
    expect(provider.errors).toEqual([]);
  });
});

describe("保存した記録からの再起動", () => {
  const client: RegisteredClient = {
    id: ClientId.from("public"),
    name: clientName as RegisteredClient["name"],
    registration: ClientRegistration.of({
      applicationType: none(), redirectUris: ValueSet.of(RedirectUri.from(callback)), authentication: ClientAuthentication.NoAuthentication,
      scopes: ValueSet.of(Scope.Openid, Scope.Profile),
    }),
  };
  const user: User = { id: AccountId.from("user-alice"), username: Username.from("alice"), password: Password.from(password) };

  const restartable = async () => {
    let now = 1_800_000_000;
    const saved = createMemoryThrottleStore();
    const signingKey = await generateSigningKey();
    const start = async (loginThrottle: LoginThrottleSettings = defaultLoginThrottle) => {
      const provider = await createOpenIdProvider({
        issuer: ServerUri.from(issuer), users: [user], clients: [client], signingKey, openStore: createMemoryStore, openThrottleStore: () => saved,
        clock: () => int(now), random: systemRandom, reportError: () => undefined, loginThrottle, transportSecurity: TransportSecurity.NotSent,
      });
      if (provider.kind === "Err") throw new Error(provider.value);
      const { handler } = provider.value;
      return { handler: (request: Request, from: RequestSource = loopback) => handler(request, from) };
    };
    const opened = async (provider: Awaited<ReturnType<typeof start>>) => {
      const browser = createBrowser(provider);
      const page = await pageOf(await browser.open(createAuthorization().parameters));
      return async (secret = password) => pageOf(await browser.submit(page, "login", { username: "alice", password: secret }));
    };
    return { start, opened, advance: (seconds: number) => { now += seconds; } };
  };

  it("照合中の記録を保存した状態から組み立て直しても、30秒後に上限の案内となり、期間が過ぎれば再びログインできる", async () => {
    const { start, opened, advance } = await restartable();
    const stopped = await opened(await start());
    vi.mocked(scrypt).mockClear();
    for (let i = 0; i < 5; i += 1) {
      vi.mocked(scrypt).mockImplementationOnce(() => undefined);
      void stopped();
    }
    await vi.waitFor(() => expect(vi.mocked(scrypt)).toHaveBeenCalledTimes(5));

    const restarted = await start();
    expect(answerOf(await (await opened(restarted))())).toEqual(busy);
    advance(29);
    expect(answerOf(await (await opened(restarted))())).toEqual(busy);
    advance(1);
    expect(answerOf(await (await opened(restarted))())).toEqual(refusedFor(870));
    advance(870);
    expect((await (await opened(restarted))()).title).toBe("情報提供の同意");
  });

  it("上限を下げて組み立て直すと、上限の案内と、下げた上限未満になるまでの待ち時間を返す", async () => {
    const { start, opened, advance } = await restartable();
    const logIn = await opened(await start());
    for (let i = 0; i < 5; i += 1) {
      if (i > 0) advance(10);
      expect(answerOf(await logIn(wrong))).toEqual(rejected);
    }
    const restarted = await start(settings({ usernameAndSource: { attempts: 2, windowSeconds: 900 } }));
    expect(answerOf(await (await opened(restarted))())).toEqual(refusedFor(890));
    advance(889);
    expect(answerOf(await (await opened(restarted))())).toEqual(refusedFor(1));
    advance(1);
    expect((await (await opened(restarted))()).title).toBe("情報提供の同意");
  });
});

describe("試行回数の制限の設定", () => {
  const invalid: readonly (readonly [string, Partial<LoginThrottleSettings>])[] = [
    ["回数が0", { source: { attempts: 0, windowSeconds: 900 } }],
    ["回数が整数でない", { username: { attempts: 1.5, windowSeconds: 900 } }],
    ["期間が0秒", { registration: { attempts: 10, windowSeconds: 0 } }],
    ["期間が数値でない", { usernameAndSource: { attempts: 5, windowSeconds: Number.NaN } }],
    ["回数が上限を超える", { source: { attempts: 10_001, windowSeconds: 900 } }],
    ["期間が上限を超える", { username: { attempts: 100, windowSeconds: 604_801 } }],
  ];

  it.each(invalid)("不正な値は失敗を返す: %s", async (_label, overrides) => {
    const failure = { kind: "Err", value: "InvalidLoginThrottle" };
    expect(createProviderConfig(ServerUri.from(issuer), [], TransportSecurity.NotSent, int(0), settings(overrides))).toEqual(failure);
    expect(await createOpenIdProvider({
      issuer: ServerUri.from(issuer), users: [], clients: [], signingKey: await generateSigningKey(), openStore: createMemoryStore,
      openThrottleStore: createMemoryThrottleStore,
      clock: () => int(0), random: systemRandom, reportError: () => undefined, loginThrottle: settings(overrides), transportSecurity: TransportSecurity.NotSent,
    })).toEqual(failure);
  });

  it.each([
    ["下限", 1, 1],
    ["上限", 10_000, 604_800],
  ])("境界の回数と期間を受け付ける: %s", (_label, attempts, windowSeconds) => {
    const boundary = { attempts, windowSeconds };
    const accepted = { usernameAndSource: boundary, source: boundary, username: boundary, registration: boundary, authorization: boundary };
    expect(createProviderConfig(ServerUri.from(issuer), [], TransportSecurity.NotSent, int(0), accepted).kind).toBe("Ok");
  });
});

describe("ログインの試行回数の制限", () => {
  it("上限を超えた試行は、パスワードを照合せずに 429 を返し、正しいパスワードも受け付けない", async () => {
    const provider = createProvider(["alice"]);
    const visitor = await visitorAt(provider);
    expect((await times(5, () => visitor.logIn())).map(answerOf)).toEqual(Array.from({ length: 5 }, () => rejected));
    vi.mocked(scrypt).mockClear();
    const refused = await visitor.logIn("alice", password);
    expect(answerOf(refused)).toEqual(refusedFor(900));
    expect([refused.headers.get("cache-control"), refused.headers.getSetCookie()]).toEqual(["no-store", []]);
    expect(refused.form("login").action).toBe(visitor.page.form("login").action);
    expect(vi.mocked(scrypt)).not.toHaveBeenCalled();
  });

  it("429 の後、認可リクエストの状態を変えず、期間が過ぎれば同じ画面からログインできる", async () => {
    const provider = createProvider(["alice"], undefined, settings({ usernameAndSource: { attempts: 2, windowSeconds: 60 } }));
    const visitor = await visitorAt(provider);
    await times(2, () => visitor.logIn());
    const before = provider.state().session.requests;
    expect(answerOf(await visitor.logIn("alice", password))).toEqual(refusedFor(60));
    expect(provider.state().session.requests).toBe(before);
    provider.advance(59);
    expect(answerOf(await visitor.logIn("alice", password))).toEqual(refusedFor(1));
    provider.advance(1);
    const consent = await visitor.logIn("alice", password);
    expect([consent.status, consent.title]).toEqual([200, "情報提供の同意"]);
  });

  it("既定値の期間が過ぎると、新しい認可リクエストでログインできる", async () => {
    const provider = createProvider(["alice"]);
    const visitor = await visitorAt(provider);
    await times(5, () => visitor.logIn());
    provider.advance(900);
    expect((await (await visitorAt(provider)).logIn("alice", password)).title).toBe("情報提供の同意");
  });

  it("成功すると組の失敗の記録を消し、送信元とユーザー名には失敗の記録を残す", async () => {
    const provider = createProvider(["alice"]);
    const first = await visitorAt(provider);
    await times(4, () => first.logIn());
    expect((await first.logIn("alice", password)).title).toBe("情報提供の同意");
    expect(kindsOf(provider)).toEqual([[], failures(4), failures(4)]);
    const second = await visitorAt(provider);
    expect((await times(6, () => second.logIn())).map(answerOf)).toEqual([...Array.from({ length: 5 }, () => rejected), refusedFor(900)]);
  });

  it("断った試行は、記録しない", async () => {
    const provider = createProvider(["alice"]);
    const visitor = await visitorAt(provider);
    await times(25, () => visitor.logIn());
    expect(kindsOf(provider)).toEqual([failures(5), failures(5), failures(5)]);
  });

  it("形式が不正な入力は、照合しないので数えない", async () => {
    const provider = createProvider(["alice"]);
    const visitor = await visitorAt(provider);
    expect((await times(6, () => visitor.logIn("alice", "short"))).map(answerOf)).toEqual(Array.from({ length: 6 }, () => rejected));
    expect(provider.throttle.entries().map(({ key }) => key.unit)).toEqual(["authorization"]);
  });

  it("登録の無いユーザー名も同じように数え、同じ応答を返す", async () => {
    const provider = createProvider(["alice"]);
    const known = await visitorAt(provider, "192.0.2.1");
    const unknown = await visitorAt(provider, "192.0.2.2");
    const comparable = ({ status, headers, body }: Page) =>
      ({ status, headers: [...headers], body: body.replace(/interaction\/[\w-]{22}\//gu, "interaction/rid/") });
    const knownAnswers = await times(6, () => known.logIn("alice"));
    const unknownAnswers = await times(6, () => unknown.logIn("mallory"));
    expect(unknownAnswers.map(comparable)).toEqual(knownAnswers.map(comparable));
    expect(unknownAnswers.map(({ status }) => status)).toEqual([200, 200, 200, 200, 200, 429]);
  });

  it("並行する12件の試行は5件だけを照合し、失敗が確定した後は上限の案内を返す", async () => {
    const provider = createProvider(["alice"]);
    const visitor = await visitorAt(provider);
    vi.mocked(scrypt).mockClear();
    const answers = await Promise.all(Array.from({ length: 12 }, () => visitor.logIn()));
    expect(answers.map(answerOf)).toEqual([...Array.from({ length: 5 }, () => rejected), ...Array.from({ length: 7 }, () => busy)]);
    expect(vi.mocked(scrypt)).toHaveBeenCalledTimes(5);
    expect(answerOf(await visitor.logIn("alice", password))).toEqual(refusedFor(900));
  });

  it("正しいパスワードを2回同時に送ると、1回目は成功し、2回目は Retry-After: 1 で断る", async () => {
    const provider = createProvider(["alice"]);
    const visitor = await visitorAt(provider);
    await times(4, () => visitor.logIn());
    const [one, other] = await Promise.all([visitor.logIn("alice", password), visitor.logIn("alice", password)]);
    expect([one.status, one.title]).toEqual([200, "情報提供の同意"]);
    expect(answerOf(other)).toEqual(busy);
    expect([other.headers.get("cache-control"), other.form("login").action]).toEqual(["no-store", visitor.page.form("login").action]);
    expect(kindsOf(provider)).toEqual([[], failures(4), failures(4)]);
    expect((await (await visitorAt(provider)).logIn("alice", password)).title).toBe("情報提供の同意");
  });

  it("照合中で断る応答は、登録の無いユーザー名でも同じになる", async () => {
    const provider = createProvider(["alice"]);
    const answersFor = async (username: string, address: string) => {
      const visitor = await visitorAt(provider, address);
      const answers = await Promise.all(Array.from({ length: 6 }, () => visitor.logIn(username)));
      return answers.map(({ status, headers, body }) => ({ status, headers: [...headers], body: body.replace(/interaction\/[\w-]{22}\//gu, "interaction/rid/") }));
    };
    const known = await answersFor("alice", "192.0.2.1");
    expect(known.at(-1)?.status).toBe(429);
    expect(await answersFor("mallory", "192.0.2.2")).toEqual(known);
  });

  it("照合が例外で終わった試行は、失敗として数える", async () => {
    const provider = createProvider(["alice"]);
    const visitor = await visitorAt(provider);
    const broken = new Error("scrypt");
    const failing = ((...args: readonly unknown[]) => (args.at(-1) as (error: Error) => void)(broken)) as unknown as typeof scrypt;
    for (let i = 0; i < 5; i += 1) vi.mocked(scrypt).mockImplementationOnce(failing);
    expect((await visitor.logIn()).status).toBe(500);
    expect(kindsOf(provider)).toEqual([failures(1), failures(1), failures(1)]);
    await times(4, () => visitor.logIn());
    expect(answerOf(await visitor.logIn("alice", password))).toEqual(refusedFor(900));
    expect(provider.errors).toEqual(Array.from({ length: 5 }, () => broken));
  });

  it("送信元が違えば、ユーザー名と送信元の組の制限は独立する", async () => {
    const provider = createProvider(["alice"]);
    const blocked = await visitorAt(provider, "192.0.2.1");
    await times(5, () => blocked.logIn());
    expect((await (await visitorAt(provider, "192.0.2.2")).logIn("alice", password)).title).toBe("情報提供の同意");
    expect(answerOf(await blocked.logIn("alice", password))).toEqual(refusedFor(900));
  });

  it("送信元の上限は、ユーザー名が違っても合算する", async () => {
    const provider = createProvider(["alice"], undefined, settings({ source: { attempts: 3, windowSeconds: 600 } }));
    const visitor = await visitorAt(provider);
    for (const username of ["bob", "carol", "dave"]) expect(answerOf(await visitor.logIn(username))).toEqual(rejected);
    expect(answerOf(await visitor.logIn("alice", password))).toEqual(refusedFor(600));
    expect((await (await visitorAt(provider, "192.0.2.2")).logIn("alice", password)).title).toBe("情報提供の同意");
  });

  it("ユーザー名の上限は、送信元が違っても合算する", async () => {
    const provider = createProvider(["alice"], undefined, settings({ username: { attempts: 3, windowSeconds: 3600 } }));
    for (const address of ["192.0.2.1", "192.0.2.2", "192.0.2.3"]) {
      expect(answerOf(await (await visitorAt(provider, address)).logIn())).toEqual(rejected);
    }
    expect(answerOf(await (await visitorAt(provider, "192.0.2.4")).logIn("alice", password))).toEqual(refusedFor(3600));
  });

  it("IPv6 の /64 と IPv4 射影アドレスを、同じ送信元として数える", async () => {
    const provider = createProvider(["alice"], undefined, settings({ usernameAndSource: { attempts: 1, windowSeconds: 900 } }));
    const statusAt = async (address: string) => (await (await visitorAt(provider, address)).logIn()).status;
    expect([
      await statusAt("2001:db8:1:2::1"),
      await statusAt("2001:db8:1:2:ffff:ffff:ffff:ffff"),
      await statusAt("2001:db8:1:3::1"),
      await statusAt("192.0.2.1"),
      await statusAt("::ffff:192.0.2.1"),
    ]).toEqual([200, 429, 200, 200, 429]);
  });

  it("期間を過ぎた記録は、定期的な削除で消える", async () => {
    const provider = createProvider(["alice"]);
    await (await visitorAt(provider)).logIn();
    provider.advance(899);
    provider.sweep();
    expect(provider.throttle.entries()).toHaveLength(3);
    provider.advance(1);
    provider.sweep();
    expect(provider.throttle.entries()).toHaveLength(1);
    provider.advance(2700);
    provider.sweep();
    expect(provider.throttle.entries()).toEqual([]);
  });
});

describe("新規登録の試行回数の制限", () => {
  const creating = (provider: Provider, address = "192.0.2.1") => visitorAt(provider, address, { prompt: "create" });

  it("送信元ごとに上限まで登録でき、超えると 429 を返す。ログインと、ほかの送信元の登録は数えない", async () => {
    const provider = createProvider(["alice"]);
    for (let i = 0; i < 10; i += 1) expect((await (await creating(provider)).register(`user-${i}`)).title).toBe("情報提供の同意");
    const visitor = await creating(provider);
    vi.mocked(scrypt).mockClear();
    const refused = await visitor.register("user-10");
    expect(answerOf(refused)).toEqual([429, "アカウント登録", tooManyRegistrations, "3600"]);
    expect([refused.headers.get("cache-control"), vi.mocked(scrypt).mock.calls.length]).toEqual(["no-store", 0]);
    expect((await (await visitorAt(provider)).logIn("alice", password)).title).toBe("情報提供の同意");
    expect((await (await creating(provider, "192.0.2.2")).register("user-10")).title).toBe("情報提供の同意");
  });

  it("期間が過ぎれば、同じ画面から登録できる", async () => {
    const provider = createProvider([], undefined, settings({ registration: { attempts: 1, windowSeconds: 60 } }));
    await (await creating(provider)).register("first");
    const visitor = await creating(provider);
    expect((await visitor.register("second")).status).toBe(429);
    provider.advance(60);
    expect((await visitor.register("second")).title).toBe("情報提供の同意");
  });
});

describe("上限に達したときの、現在の画面", () => {
  const opened = async (browser: Browser, overrides: Readonly<Record<string, string>> = {}) =>
    pageOf(await browser.open(createAuthorization("public", overrides).parameters));
  const exhaust = async (browser: Browser, page: Page) => {
    for (let i = 0; i < 5; i += 1) await browser.submit(page, "login", { username: "alice", password: wrong });
    return pageOf(await browser.submit(page, "login", { username: "alice", password: wrong }));
  };
  const consented = async (browser: Browser, page: Page, username = "alice") =>
    browser.submit(await pageOf(await browser.submit(page, "login", { username, password })), "consent");

  it("続行の確認なら、その画面に通知を加えて返し、続行とキャンセルができる", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const [first, second] = [await opened(browser), await opened(browser)];
    await consented(browser, first);
    const refused = await exhaust(browser, second);
    expect([refused.status, refused.title, refused.notice, refused.headers.get("retry-after")]).toEqual([429, "続行の確認", tooManyLogins, "900"]);
    expect(refused.headers.getSetCookie()).toEqual([]);
    expect(refused.form("cancel").action).toContain("/cancel");
    expect(locationOf(await browser.submit(refused, "complete")).searchParams.has("code")).toBe(true);
  });

  it("同意なら、同意のフォームを残す", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const [first, second] = [await opened(browser), await opened(browser)];
    await browser.submit(first, "login", { username: "alice", password });
    const refused = await exhaust(browser, second);
    expect([refused.status, refused.title, refused.notice]).toEqual([429, "情報提供の同意", tooManyLogins]);
    expect((await browser.submit(refused, "consent")).status).toBe(303);
  });

  it("アカウントの選択なら、選択のフォームを残す", async () => {
    const provider = createProvider(["alice", "bob"]);
    const browser = createBrowser(provider);
    const stale = await opened(browser);
    await consented(browser, await opened(browser));
    await consented(browser, await opened(browser, { prompt: "login" }), "bob");
    const refused = await exhaust(browser, stale);
    expect([refused.status, refused.title, refused.notice]).toEqual([429, "アカウントの選択", tooManyLogins]);
    expect(refused.form("select-account").buttons.map(({ label }) => label)).toEqual(["alice", "bob"]);
  });

  it("アカウント登録なら、登録のフォームを残す", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const page = await opened(browser, { prompt: "create" });
    let refused = page;
    for (let i = 0; i < 6; i += 1) {
      refused = await pageOf(await browser.send(page.form("register").action.replace(/register$/u, "login"), {
        method: "POST",
        headers: { origin: issuer, "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ username: "alice", password: wrong }).toString(),
      }));
    }
    expect([refused.status, refused.title, refused.notice]).toEqual([429, "アカウント登録", tooManyLogins]);
    expect(refused.form("register").action).toBe(page.form("register").action);
  });

  it("操作できる画面が無い終了した手続きなら、フォームの無い画面を返す", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const page = await opened(browser);
    const kept = new Map(browser.cookies);
    await browser.submit(page, "cancel");
    const replayed = () => createBrowser(provider, kept).submit(page, "login", { username: "alice", password: wrong });
    for (let i = 0; i < 5; i += 1) await replayed();
    const refused = await pageOf(await replayed());
    expect([refused.status, refused.title, refused.notice]).toEqual([429, "試行回数の制限", tooManyLogins]);
    expect(refused.body).not.toContain("<form");
  });
});
