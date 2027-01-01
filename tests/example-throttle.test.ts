import { scrypt } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { defaultLoginThrottle, createProviderConfig } from "../examples/typescript-op/config.ts";
import type { LoginThrottleSettings, RegisteredClient } from "../examples/typescript-op/config.ts";
import { createOpenIdProvider } from "../examples/typescript-op/demo.ts";
import type { User } from "../examples/typescript-op/demo.ts";
import { CounterKey, LoginThrottle } from "../examples/typescript-op/domain/login-throttle.ts";
import type { LoginReservation } from "../examples/typescript-op/domain/login-throttle.ts";
import { RequestSource } from "../examples/typescript-op/domain/request-source.ts";
import { Password, Username } from "../examples/typescript-op/host/accounts.ts";
import { generateSigningKey } from "../examples/typescript-op/host/keys.ts";
import { systemRandom } from "../examples/typescript-op/host/random.ts";
import { createMemoryStore } from "../examples/typescript-op/store/memory.ts";
import type { OpenStore, Store } from "../examples/typescript-op/store/memory.ts";
import { int, none, ValueSet } from "../generated/typescript/runtime.ts";
import type { Int } from "../generated/typescript/runtime.ts";
import { AccountId, ClientAuthentication, ClientId, ClientRegistration, RedirectUri, ServerUri } from "../generated/typescript/session.ts";
import { callback, clientName, createAuthorization, createBrowser, createProvider, issuer, locationOf, loopback, pageOf, password } from "./support/example-op.ts";
import type { Browser, Page, Provider } from "./support/example-op.ts";
import { seedOf } from "./support/seed.ts";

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

const counterIn = ({ counters }: LoginThrottle, key: CounterKey) => (counters.has(key) ? counters.get(key) : undefined);
const countersOf = (provider: Provider, username = "alice", address = "192.0.2.1") => {
  const here = source(address);
  const name = Username.from(username);
  const keys = [CounterKey.usernameAndSource(name, here), CounterKey.source(here), CounterKey.username(name)];
  return keys.map((key) => counterIn(provider.throttle(), key));
};
const counted = (failures: number, pending = 0) =>
  expect.objectContaining({ kind: "Counting", failures, pending: Array.from({ length: pending }, () => expect.anything()) });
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
  ])("%s は %s として数える", (address, expected) => {
    expect(RequestSource.parse(address)).toEqual({ kind: "Ok", value: expected });
  });

  it.each([undefined, "", "localhost", "192.0.2.256", "2001:db8::/64"])("アドレスでない値を拒否する: %s", (address) => {
    expect(RequestSource.parse(address)).toEqual({ kind: "Err", value: "NotAnAddress" });
  });
});

describe("カウンタの状態遷移", () => {
  const configured = createProviderConfig(ServerUri.from(issuer), []);
  if (configured.kind === "Err") throw new Error(configured.value);
  const policy = configured.value.loginThrottle;
  const alice = Username.from("alice");
  const here = source("192.0.2.1");
  const keys = [CounterKey.usernameAndSource(alice, here), CounterKey.source(here), CounterKey.username(alice)] as const;
  const [pair, bySource, byUsername] = keys;
  const start = int(1000);

  const attempt = (current: LoginThrottle, now: Int = start) => LoginThrottle.reserveLogin(current, policy, alice, here, now);
  const refusalAt = (current: LoginThrottle, now: Int = start) => {
    const attempted = attempt(current, now);
    return attempted.kind === "Err" ? attempted.value.refusal : "Ok";
  };
  const reserve = (current: LoginThrottle, now: Int = start) => {
    const attempted = attempt(current, now);
    if (attempted.kind === "Err") throw new Error(attempted.value.refusal.kind);
    return attempted.value;
  };
  const reserved = (count: number): { readonly throttle: LoginThrottle; readonly reservations: readonly LoginReservation[] } => {
    let throttle = LoginThrottle.empty();
    const reservations: LoginReservation[] = [];
    for (let i = 0; i < count; i += 1) {
      const attempted = reserve(throttle);
      throttle = attempted.throttle;
      reservations.push(attempted.reservation);
    }
    return { throttle, reservations };
  };
  const failAll = (current: LoginThrottle, reservations: readonly LoginReservation[], now: Int = start) =>
    reservations.reduce((throttle, each) => LoginThrottle.fail(throttle, policy, each, now), current);
  const failed = (count: number) => {
    const { throttle, reservations } = reserved(count);
    return failAll(throttle, reservations);
  };
  const first = (reservations: readonly LoginReservation[]): LoginReservation => {
    const [found] = reservations;
    if (found === undefined) throw new Error("予約がありません");
    return found;
  };
  const sweptAt = (current: LoginThrottle, now: number) => LoginThrottle.discardLapsed(current, policy, int(now));
  const countersIn = (current: LoginThrottle) => keys.map((key) => counterIn(current, key));

  it("既定値は、組が15分で5回、送信元が15分で30回、ユーザー名が1時間で100回、新規登録が1時間で10回、照合の制限時間が30秒である", () => {
    expect(policy).toEqual({
      usernameAndSource: { limit: 5, window: 900, block: 900 },
      source: { limit: 30, window: 900, block: 900 },
      username: { limit: 100, window: 3600, block: 3600 },
      registration: { limit: 10, window: 3600, block: 3600 },
      verificationTimeout: 30,
    });
  });

  it("予約は照合中として数え、失敗が確定するまで停止しない", () => {
    const { throttle } = reserved(5);
    expect(countersIn(throttle)).toEqual([counted(0, 5), counted(0, 5), counted(0, 5)]);
    expect(refusalAt(throttle)).toEqual({ kind: "Busy", retryAfter: 1 });
  });

  it("確定した失敗が上限に達した時刻から停止し、停止が終わる時刻に数え直す", () => {
    const { throttle, reservations } = reserved(5);
    const blocked = failAll(throttle, reservations, int(1010));
    expect(counterIn(blocked, pair)).toMatchObject({ kind: "Blocked", until: 1910 });
    expect(refusalAt(blocked, int(1909))).toEqual({ kind: "Blocked", retryAfter: 1 });
    expect(counterIn(reserve(blocked, int(1910)).throttle, pair)).toEqual(counted(0, 1));
  });

  it("成功すると、組のカウンタを消し、ほかのカウンタはその試行の予約だけを取り消す", () => {
    const { throttle, reservations } = reserved(1);
    const again = reserve(failed(4));
    expect([...LoginThrottle.succeed(throttle, policy, first(reservations), start).counters]).toEqual([]);
    const after = LoginThrottle.succeed(again.throttle, policy, again.reservation, start);
    expect(countersIn(after)).toEqual([undefined, counted(4), counted(4)]);
  });

  it("組のカウンタを消した後に、照合中のほかの予約が確定しても、回数は負にならない", () => {
    const { throttle, reservations: [a, b, c] } = reserved(3);
    if (a === undefined || b === undefined || c === undefined) throw new Error("予約がありません");
    const succeeded = LoginThrottle.succeed(throttle, policy, a, start);
    expect(countersIn(succeeded)).toEqual([counted(0, 2), counted(0, 2), counted(0, 2)]);
    const settled = LoginThrottle.succeed(LoginThrottle.fail(succeeded, policy, b, start), policy, c, start);
    expect(countersIn(settled)).toEqual([undefined, counted(1), counted(1)]);
  });

  it("照合中の予約は、期限の前に時間枠が終わると、次の時間枠に引き継ぐ", () => {
    let throttle = LoginThrottle.empty();
    for (let i = 0; i < 5; i += 1) throttle = reserve(throttle, int(i === 0 ? 1000 : 1890)).throttle;
    const carried = sweptAt(throttle, 1905);
    expect(counterIn(carried, pair)).toEqual(counted(0, 4));
    expect(counterIn(reserve(carried, int(1905)).throttle, pair)).toEqual(counted(0, 5));
  });

  it("期限を過ぎたカウンタだけを削除する", () => {
    const throttle = failed(1);
    expect(sweptAt(throttle, 1899).counters.size).toBe(3);
    expect([...sweptAt(throttle, 1900).counters].map(([key]) => key)).toEqual([byUsername]);
    expect([...sweptAt(throttle, 4600).counters]).toEqual([]);
    expect(counterIn(throttle, bySource)).toEqual(counted(1));
  });

  it("上限の数の予約が確定されないと、期限までは照合中とし、期限から停止して、停止の後は受け付ける", () => {
    const { throttle } = reserved(5);
    expect(refusalAt(throttle, int(1029))).toEqual({ kind: "Busy", retryAfter: 1 });
    expect(refusalAt(throttle, int(1030))).toEqual({ kind: "Blocked", retryAfter: 900 });
    expect(refusalAt(throttle, int(1929))).toEqual({ kind: "Blocked", retryAfter: 1 });
    expect(refusalAt(throttle, int(1930))).toBe("Ok");
  });

  it("定期的な削除は、期限を過ぎた予約を失敗にしてから、期限を過ぎたカウンタを削除する", () => {
    const { throttle } = reserved(5);
    const swept = sweptAt(throttle, 1500);
    expect(counterIn(swept, pair)).toMatchObject({ kind: "Blocked", until: 1930 });
    expect(counterIn(swept, bySource)).toEqual(counted(5));
    expect(counterIn(sweptAt(swept, 1930), pair)).toBeUndefined();
    expect([...sweptAt(throttle, 9000).counters]).toEqual([]);
  });

  it("期限を過ぎた後に届いた失敗の確定は、失敗を二重に数えない", () => {
    const { throttle, reservation } = reserve(LoginThrottle.empty());
    const late = LoginThrottle.fail(throttle, policy, reservation, int(1040));
    expect(countersIn(late)).toEqual([counted(1), counted(1), counted(1)]);
  });

  it("期限を過ぎた後に届いた成功の確定は、組のカウンタを消し、送信元とユーザー名を変えない", () => {
    const { throttle, reservation } = reserve(LoginThrottle.empty());
    const late = LoginThrottle.succeed(throttle, policy, reservation, int(1030));
    expect(countersIn(late)).toEqual([undefined, counted(1), counted(1)]);
    const blocking = reserved(5);
    const cleared = LoginThrottle.succeed(blocking.throttle, policy, first(blocking.reservations), int(1030));
    expect(countersIn(cleared)).toEqual([undefined, counted(5), counted(5)]);
  });

  it("期限を過ぎた予約の確定は、後の予約を取り除かない", () => {
    const old = reserve(LoginThrottle.empty());
    const next = reserve(old.throttle, int(1035));
    const failedLate = LoginThrottle.fail(next.throttle, policy, old.reservation, int(1040));
    expect(countersIn(failedLate)).toEqual([counted(1, 1), counted(1, 1), counted(1, 1)]);
    const succeededLate = LoginThrottle.succeed(next.throttle, policy, old.reservation, int(1040));
    expect(countersIn(succeededLate)).toEqual([counted(0, 1), counted(1, 1), counted(1, 1)]);
  });

  it("期限が同じ予約は、確定した予約だけを取り除く", () => {
    const { throttle, reservations: [a, b, c] } = reserved(3);
    if (a === undefined || b === undefined || c === undefined) throw new Error("予約がありません");
    const succeeded = LoginThrottle.succeed(throttle, policy, b, int(1001));
    const settled = LoginThrottle.fail(succeeded, policy, a, int(1002));
    expect(counterIn(settled, pair)).toMatchObject({ failures: 1, pending: [{ id: c.id, expiresAt: 1030 }] });
    expect(countersIn(sweptAt(settled, 1030))).toEqual([counted(2), counted(2), counted(2)]);
  });

  it("カウンタを削除した後の予約は、前の予約と同じ識別子にならない", () => {
    const old = reserve(LoginThrottle.empty());
    const emptied = LoginThrottle.succeed(old.throttle, policy, old.reservation, start);
    const next = reserve(emptied);
    expect(next.reservation.id).not.toBe(old.reservation.id);
    expect(countersIn(LoginThrottle.fail(next.throttle, policy, old.reservation, start))).toEqual([counted(0, 1), counted(0, 1), counted(0, 1)]);
  });

  it("時間枠をまたぐ予約の期限は、時刻の順に処理し、終わった時間枠の失敗を残さない", () => {
    const { throttle } = reserve(reserve(LoginThrottle.empty()).throttle, int(1890));
    expect(counterIn(sweptAt(throttle, 1910), pair)).toEqual(counted(0, 1));
    const after = sweptAt(throttle, 1925);
    expect(counterIn(after, pair)).toMatchObject({ kind: "Counting", failures: 1, pending: [], resetsAt: 2820 });
    expect(counterIn(sweptAt(throttle, 2820), pair)).toBeUndefined();
  });

  it("時間枠の終わりをまたいだ予約が期限で上限に達すると、その期限の時刻から停止する", () => {
    let throttle = sweptAt(reserve(LoginThrottle.empty()).throttle, 1890);
    for (let i = 0; i < 4; i += 1) throttle = reserve(throttle, int(1890)).throttle;
    throttle = reserve(throttle, int(1900)).throttle;
    expect(counterIn(sweptAt(throttle, 1925), pair)).toEqual(counted(4, 1));
    expect(counterIn(sweptAt(throttle, 1935), pair)).toMatchObject({ kind: "Blocked", until: 2830 });
  });

  it("時計が戻ると、停止の終わりを現在の時刻に停止時間を足した時刻まで早める", () => {
    const blocked = failed(5);
    expect(counterIn(sweptAt(blocked, 500), pair)).toMatchObject({ kind: "Blocked", until: 1400 });
    expect(refusalAt(blocked, int(500))).toEqual({ kind: "Blocked", retryAfter: 900 });
    const refused = attempt(blocked, int(500));
    expect(refused.kind === "Err" ? counterIn(refused.value.throttle, pair) : undefined).toMatchObject({ until: 1400 });
  });

  it("時計が戻ると、時間枠と予約の期限を早め、自分の予約だけを確定できる", () => {
    const one = reserve(LoginThrottle.empty());
    const other = reserve(one.throttle, int(1005));
    const back = sweptAt(other.throttle, 100);
    expect(counterIn(back, pair)).toMatchObject({ resetsAt: 1000, pending: [{ id: one.reservation.id, expiresAt: 130 }, { id: other.reservation.id, expiresAt: 130 }] });
    const succeeded = LoginThrottle.succeed(back, policy, other.reservation, int(101));
    expect(counterIn(succeeded, bySource)).toMatchObject({ pending: [{ id: one.reservation.id }] });
    expect(countersIn(LoginThrottle.fail(succeeded, policy, one.reservation, int(102)))).toEqual([counted(1), counted(1), counted(1)]);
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

  type Open = { readonly reservation: LoginReservation; readonly deadline: number; readonly keys: readonly CounterKey[] };

  const run = (seed: number, clockMovesBack: boolean) => {
    const below = generatorOf(seed);
    const rule = () => ({ attempts: 1 + below(4), windowSeconds: 3 + below(8) });
    const pairRule = rule();
    const configured = createProviderConfig(ServerUri.from(issuer), [], {
      usernameAndSource: { ...pairRule, blockSeconds: pairRule.windowSeconds + below(6) },
      source: rule(),
      username: rule(),
      registration: rule(),
      verificationTimeoutSeconds: 1 + below(2),
    });
    if (configured.kind === "Err") throw new Error(configured.value);
    const policy = configured.value.loginThrottle;
    const timeout = Number(policy.verificationTimeout);
    const keysOf = (username: Username, from: RequestSource) =>
      [[CounterKey.usernameAndSource(username, from), policy.usernameAndSource], [CounterKey.source(from), policy.source], [CounterKey.username(username), policy.username]] as const;

    let now = 1_000_000;
    let swept = LoginThrottle.empty();
    let untouched = LoginThrottle.empty();
    let open: Open[] = [];
    const settle = (transition: typeof LoginThrottle.fail) => {
      if (open.length === 0) return;
      const chosen = pick(below, open);
      swept = transition(swept, policy, chosen.reservation, int(now));
      untouched = transition(untouched, policy, chosen.reservation, int(now));
      open = open.filter((each) => each !== chosen);
    };

    for (let step = 0; step < 300; step += 1) {
      const operation = below(6);
      if (operation <= 1) {
        const [username, from] = [pick(below, usernames), pick(below, sources)];
        const attempted = LoginThrottle.reserveLogin(swept, policy, username, from, int(now));
        const compared = LoginThrottle.reserveLogin(untouched, policy, username, from, int(now));
        if (!clockMovesBack) expect(attempted.kind === "Ok" ? "Ok" : attempted.value.refusal).toEqual(compared.kind === "Ok" ? "Ok" : compared.value.refusal);
        swept = attempted.value.throttle;
        untouched = compared.value.throttle;
        if (attempted.kind === "Ok") {
          open.push({ reservation: attempted.value.reservation, deadline: now + timeout, keys: keysOf(username, from).map(([key]) => key) });
        } else {
          const longest = Math.max(...keysOf(username, from).map(([, { block }]) => Number(block)));
          expect(Number(attempted.value.refusal.retryAfter)).toBeLessThanOrEqual(longest);
        }
      } else if (operation === 2) {
        settle(LoginThrottle.succeed);
      } else if (operation === 3) {
        settle(LoginThrottle.fail);
      } else if (operation === 4) {
        const backwards = clockMovesBack && below(3) === 0;
        now += backwards ? -below(below(3) === 0 ? 100_000 : 10) : below(below(5) === 0 ? (clockMovesBack ? 100_000 : 20) : 3);
      } else {
        swept = LoginThrottle.discardLapsed(swept, policy, int(now));
      }

      const current = LoginThrottle.discardLapsed(swept, policy, int(now));
      for (const username of usernames) {
        for (const from of sources) {
          for (const [key, { limit, window, block }] of keysOf(username, from)) {
            const counter = counterIn(current, key);
            if (counter === undefined) continue;
            if (counter.kind === "Blocked") {
              expect(counter.until - now).toBeGreaterThan(0);
              expect(counter.until - now).toBeLessThanOrEqual(block);
              continue;
            }
            expect(counter.failures + counter.pending.length).toBeLessThanOrEqual(limit);
            expect(counter.resetsAt - now).toBeLessThanOrEqual(window);
            for (const { expiresAt } of counter.pending) {
              expect(expiresAt - now).toBeGreaterThan(0);
              expect(expiresAt - now).toBeLessThanOrEqual(timeout);
            }
            const ids = counter.pending.map(({ id }) => id);
            const unsettled = open.filter(({ keys }) => keys.includes(key));
            expect(ids.filter((id) => !unsettled.some(({ reservation }) => reservation.id === id))).toEqual([]);
            if (!clockMovesBack) {
              expect(ids).toEqual(unsettled.filter(({ deadline }) => deadline > now).map(({ reservation }) => reservation.id));
            }
          }
        }
      }
    }

    const later = int(now + 100);
    const observed = [swept, untouched].map((state) => LoginThrottle.discardLapsed(state, policy, int(now)));
    for (const state of observed) {
      for (const username of usernames) {
        for (const from of sources) {
          expect(LoginThrottle.reserveLogin(state, policy, username, from, later).kind).toBe("Ok");
        }
      }
    }
  };

  it("時刻が戻らなければ、照合中と失敗の合計は上限を超えず、削除の時期は結果を変えない", () => {
    for (let index = 0; index < 40; index += 1) run(seedOf("operation", `login-throttle:${index}`), false);
  });

  it("時計が進み、戻っても、期限は設定の時間を超えず、いずれ受け付ける", () => {
    for (let index = 0; index < 40; index += 1) run(seedOf("operation", `login-throttle-clock:${index}`), true);
  });
});

describe("時計の進みと戻り", () => {
  const loggedIn = async (provider: Provider) => (await (await visitorAt(provider)).logIn("alice", password)).title;

  it("時計が1日進んだ状態で定期的な削除が実行されても、時刻が戻った後の停止は15分で終わる", async () => {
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

  it("時計が進んでいる間に始まった停止は、時刻が戻った後に停止時間を超えて続かない", async () => {
    const provider = createProvider(["alice"]);
    provider.advance(86_400);
    const visitor = await visitorAt(provider);
    await times(5, () => visitor.logIn());
    provider.advance(-86_400);
    expect(answerOf(await visitor.logIn("alice", password))).toEqual(refusedFor(900));
    provider.advance(900);
    expect(await loggedIn(provider)).toBe("情報提供の同意");
  });

  it("停止時間が604,800秒で時計が1秒戻っても、429 を返す", async () => {
    const week = { attempts: 1, windowSeconds: 604_800, blockSeconds: 604_800 };
    const provider = createProvider(["alice"], undefined, settings({ usernameAndSource: week }));
    const visitor = await visitorAt(provider);
    provider.advance(10);
    await visitor.logIn();
    provider.advance(-1);
    expect(answerOf(await visitor.logIn("alice", password))).toEqual(refusedFor(604_800));
    expect(provider.errors).toEqual([]);
  });
});

describe("照合の途中で停止したプロセス", () => {
  const persisted = (): OpenStore => {
    let saved: unknown;
    return <S>(initial: S, refresh: (state: S) => S): Store<S> => {
      const store = createMemoryStore(saved === undefined ? initial : (saved as S), refresh);
      return {
        read: store.read,
        transact: (run) => store.transact((state) => {
          const step = run(state);
          saved = step.state;
          return step;
        }),
      };
    };
  };
  const client: RegisteredClient = {
    id: ClientId.from("public"),
    name: clientName as RegisteredClient["name"],
    registration: ClientRegistration.of({
      applicationType: none(), redirectUris: ValueSet.of(RedirectUri.from(callback)), authentication: ClientAuthentication.NoAuthentication,
    }),
  };
  const user: User = { id: AccountId.from("user-alice"), username: Username.from("alice"), password: Password.from(password) };

  it("予約を保存した状態から組み立て直しても、期限と停止時間が過ぎれば再びログインできる", async () => {
    let now = 1_800_000_000;
    const openThrottleStore = persisted();
    const signingKey = await generateSigningKey();
    const start = async () => {
      const provider = await createOpenIdProvider({
        issuer: ServerUri.from(issuer), users: [user], clients: [client], signingKey, openStore: createMemoryStore, openThrottleStore,
        clock: () => int(now), random: systemRandom, reportError: () => undefined,
      });
      if (provider.kind === "Err") throw new Error(provider.value);
      const { handler } = provider.value;
      return { handler: (request: Request, from: RequestSource = loopback) => handler(request, from) };
    };
    const opened = async (provider: Awaited<ReturnType<typeof start>>) => {
      const browser = createBrowser(provider);
      const page = await pageOf(await browser.open(createAuthorization().parameters));
      return async () => pageOf(await browser.submit(page, "login", { username: "alice", password }));
    };

    const stopped = await opened(await start());
    vi.mocked(scrypt).mockClear();
    for (let i = 0; i < 5; i += 1) {
      vi.mocked(scrypt).mockImplementationOnce(() => undefined);
      void stopped();
    }
    await vi.waitFor(() => expect(vi.mocked(scrypt)).toHaveBeenCalledTimes(5));

    const restarted = await start();
    expect(answerOf(await (await opened(restarted))())).toEqual(busy);
    now += 30;
    expect(answerOf(await (await opened(restarted))())).toEqual(refusedFor(900));
    now += 900;
    expect((await (await opened(restarted))()).title).toBe("情報提供の同意");
  });
});

describe("試行回数の制限の設定", () => {
  const invalid: readonly (readonly [string, Partial<LoginThrottleSettings>])[] = [
    ["回数が0", { source: { attempts: 0, windowSeconds: 900 } }],
    ["回数が整数でない", { username: { attempts: 1.5, windowSeconds: 900 } }],
    ["時間枠が0秒", { registration: { attempts: 10, windowSeconds: 0 } }],
    ["停止が0秒", { usernameAndSource: { attempts: 5, windowSeconds: 900, blockSeconds: 0 } }],
    ["時間枠が数値でない", { usernameAndSource: { attempts: 5, windowSeconds: Number.NaN, blockSeconds: 900 } }],
    ["回数が上限を超える", { source: { attempts: 1_000_001, windowSeconds: 900 } }],
    ["時間枠が上限を超える", { username: { attempts: 100, windowSeconds: 604_801 } }],
    ["停止が上限を超える", { usernameAndSource: { attempts: 5, windowSeconds: 900, blockSeconds: 604_801 } }],
    ["停止が時間枠より短い", { usernameAndSource: { attempts: 5, windowSeconds: 900, blockSeconds: 899 } }],
    ["照合の制限時間が0秒", { verificationTimeoutSeconds: 0 }],
    ["照合の制限時間が整数でない", { verificationTimeoutSeconds: 1.5 }],
    ["照合の制限時間が組の時間枠以上", { verificationTimeoutSeconds: 900 }],
    ["時間枠が既定の照合の制限時間以下", { registration: { attempts: 10, windowSeconds: 30 } }],
  ];

  it.each(invalid)("不正な値は失敗を返す: %s", async (_label, overrides) => {
    const failure = { kind: "Err", value: "InvalidLoginThrottle" };
    expect(createProviderConfig(ServerUri.from(issuer), [], settings(overrides))).toEqual(failure);
    expect(await createOpenIdProvider({
      issuer: ServerUri.from(issuer), users: [], clients: [], signingKey: await generateSigningKey(), openStore: createMemoryStore,
      openThrottleStore: createMemoryStore,
      clock: () => int(0), random: systemRandom, reportError: () => undefined, loginThrottle: settings(overrides),
    })).toEqual(failure);
  });

  it.each([
    ["下限", 1, 2, 1],
    ["上限", 1_000_000, 604_800, 604_799],
  ])("境界の回数と時間を受け付ける: %s", (_label, attempts, windowSeconds, verificationTimeoutSeconds) => {
    const boundary = { attempts, windowSeconds };
    const accepted = {
      usernameAndSource: { ...boundary, blockSeconds: windowSeconds }, source: boundary, username: boundary, registration: boundary, verificationTimeoutSeconds,
    };
    expect(createProviderConfig(ServerUri.from(issuer), [], accepted).kind).toBe("Ok");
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

  it("429 の後、認可リクエストの状態を変えず、停止が終われば同じ画面からログインできる", async () => {
    const provider = createProvider(["alice"], undefined, settings({ usernameAndSource: { attempts: 2, windowSeconds: 60, blockSeconds: 60 } }));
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

  it("既定値の停止が終わると、新しい認可リクエストでログインできる", async () => {
    const provider = createProvider(["alice"]);
    const visitor = await visitorAt(provider);
    await times(5, () => visitor.logIn());
    provider.advance(900);
    expect((await (await visitorAt(provider)).logIn("alice", password)).title).toBe("情報提供の同意");
  });

  it("成功すると組のカウンタを消し、送信元とユーザー名のカウンタには失敗だけを残す", async () => {
    const provider = createProvider(["alice"]);
    const first = await visitorAt(provider);
    await times(4, () => first.logIn());
    expect((await first.logIn("alice", password)).title).toBe("情報提供の同意");
    expect(countersOf(provider)).toEqual([undefined, counted(4), counted(4)]);
    const second = await visitorAt(provider);
    expect((await times(6, () => second.logIn())).map(answerOf)).toEqual([...Array.from({ length: 5 }, () => rejected), refusedFor(900)]);
  });

  it("断った試行は、どのカウンタにも数えない", async () => {
    const provider = createProvider(["alice"]);
    const visitor = await visitorAt(provider);
    await times(25, () => visitor.logIn());
    expect(countersOf(provider)).toEqual([expect.objectContaining({ kind: "Blocked" }), counted(5), counted(5)]);
  });

  it("形式が不正な入力は、照合しないので数えない", async () => {
    const provider = createProvider(["alice"]);
    const visitor = await visitorAt(provider);
    expect((await times(6, () => visitor.logIn("alice", "short"))).map(answerOf)).toEqual(Array.from({ length: 6 }, () => rejected));
    expect(provider.throttle().counters.size).toBe(0);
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

  it("並行する試行は、上限の回数だけを照合し、確定した後は停止する", async () => {
    const provider = createProvider(["alice"]);
    const visitor = await visitorAt(provider);
    vi.mocked(scrypt).mockClear();
    const answers = await Promise.all(Array.from({ length: 12 }, () => visitor.logIn()));
    expect(answers.map(answerOf)).toEqual([...Array.from({ length: 5 }, () => rejected), ...Array.from({ length: 7 }, () => busy)]);
    expect(vi.mocked(scrypt)).toHaveBeenCalledTimes(5);
    expect(answerOf(await visitor.logIn("alice", password))).toEqual(refusedFor(900));
  });

  it("照合中の予約で上限になる試行は、停止にせず Retry-After: 1 で断る", async () => {
    const provider = createProvider(["alice"]);
    const visitor = await visitorAt(provider);
    await times(4, () => visitor.logIn());
    const [one, other] = await Promise.all([visitor.logIn("alice", password), visitor.logIn("alice", password)]);
    expect([one.status, one.title]).toEqual([200, "情報提供の同意"]);
    expect(answerOf(other)).toEqual(busy);
    expect([other.headers.get("cache-control"), other.form("login").action]).toEqual(["no-store", visitor.page.form("login").action]);
    expect(countersOf(provider)).toEqual([undefined, counted(4), counted(4)]);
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
    expect(countersOf(provider)).toEqual([counted(1), counted(1), counted(1)]);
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
    const provider = createProvider(["alice"], undefined, settings({ usernameAndSource: { attempts: 1, windowSeconds: 900, blockSeconds: 900 } }));
    const statusAt = async (address: string) => (await (await visitorAt(provider, address)).logIn()).status;
    expect([
      await statusAt("2001:db8:1:2::1"),
      await statusAt("2001:db8:1:2:ffff:ffff:ffff:ffff"),
      await statusAt("2001:db8:1:3::1"),
      await statusAt("192.0.2.1"),
      await statusAt("::ffff:192.0.2.1"),
    ]).toEqual([200, 429, 200, 200, 429]);
  });

  it("期限を過ぎたカウンタは、定期的な削除で消える", async () => {
    const provider = createProvider(["alice"]);
    await (await visitorAt(provider)).logIn();
    provider.advance(899);
    provider.sweep();
    expect(provider.throttle().counters.size).toBe(3);
    provider.advance(1);
    provider.sweep();
    expect(provider.throttle().counters.size).toBe(1);
    provider.advance(2700);
    provider.sweep();
    expect(provider.throttle().counters.size).toBe(0);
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

  it("停止が終われば、同じ画面から登録できる", async () => {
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
