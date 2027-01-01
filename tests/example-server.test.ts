import { execFile } from "node:child_process";
import { EventEmitter, once } from "node:events";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { request as httpsRequest } from "node:https";
import type { IncomingMessage } from "node:http";
import { connect as connectTcp, createServer, Server } from "node:net";
import { networkInterfaces, tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";
import { connect } from "node:tls";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { systemClock } from "../examples/typescript-op/host/clock.ts";
import { systemRandom } from "../examples/typescript-op/host/random.ts";
import { systemRepeat } from "../examples/typescript-op/host/timer.ts";
import type { Repeat } from "../examples/typescript-op/host/timer.ts";
import type { Handler } from "../examples/typescript-op/http/dispatch.ts";
import { createCertificate } from "../examples/typescript-op/server/certificate.ts";
import type { Certificate } from "../examples/typescript-op/server/certificate.ts";
import { createHttpsSend } from "../examples/typescript-op/server/https-send.ts";
import { listen } from "../examples/typescript-op/server/listen.ts";
import { describeError } from "../examples/typescript-op/server/report.ts";
import { clientAddresses, clientOrigin, Port, providerOrigin, readPorts } from "../examples/typescript-op/server/settings.ts";
import type { Ports } from "../examples/typescript-op/server/settings.ts";
import { startServers } from "../examples/typescript-op/server/start.ts";
import type { Running } from "../examples/typescript-op/server/start.ts";
import { int } from "../generated/typescript/runtime.ts";
import { createVisitor, logIn } from "./support/example-demo.ts";
import { callback, createProvider, credentials, issuer } from "./support/example-op.ts";

let directory = "";
let certificate: Certificate = { key: "", cert: "" };

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), "saniwa-example-"));
  const created = await createCertificate(directory);
  if (created.kind === "Err") throw new Error(created.value);
  certificate = created.value;
});

afterAll(() => rm(directory, { recursive: true, force: true }));

const serving = async <T>(handler: Handler, use: (port: number, errors: readonly unknown[]) => Promise<T>, origin?: string): Promise<T> => {
  const errors: unknown[] = [];
  const listening = await listen({
    certificate,
    addresses: clientAddresses,
    port: 0,
    originOf: (port) => origin ?? providerOrigin(port),
    handler,
    reportError: (error) => errors.push(error),
  });
  if (listening.kind === "Err") throw new Error(listening.value.kind);
  try {
    return await use(listening.value.port, errors);
  } finally {
    await listening.value.close();
  }
};

type Received = { readonly status: number | undefined; readonly headers: IncomingMessage["headers"]; readonly body: string };

const exchangeRaw = (port: number, method: string, path: string, headers: readonly string[], body = ""): Promise<Received> =>
  new Promise((resolve, reject) => {
    const options = { host: "127.0.0.1", port, method, path, headers: ["Host", "localhost", ...headers], ca: certificate.cert, agent: false, maxHeaderSize: 512 * 1024 };
    httpsRequest(options, (incoming) => {
      const chunks: Buffer[] = [];
      incoming.on("data", (chunk: Buffer) => chunks.push(chunk));
      incoming.on("end", () => resolve({ status: incoming.statusCode, headers: incoming.headers, body: Buffer.concat(chunks).toString("utf8") }));
      incoming.on("error", reject);
    }).on("error", reject).end(body);
  });

const canConnect = (host: string, port: number): Promise<boolean> =>
  new Promise((resolve) => {
    const socket = connectTcp({ host, port });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });

const firstAnswer = async (port: number, path: string): Promise<number | undefined> => {
  while (!(await canConnect("127.0.0.1", port))) await setTimeout(1);
  return Promise.race([exchangeRaw(port, "GET", path, []).then(({ status }) => status), setTimeout(5_000, undefined)]);
};

const freePort = async (): Promise<Port> => {
  const server = createServer().listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  const port = Port.parse(typeof address === "object" && address !== null ? String(address.port) : undefined);
  server.close();
  await once(server, "close");
  if (port.kind === "Err") throw new Error(port.value);
  return port.value;
};

const freePorts = async (): Promise<Ports> => ({ provider: await freePort(), client: await freePort() });

const attempt = (ports: Ports, reportError: (error: unknown) => void = () => undefined) =>
  startServers({ ports, certificate, clock: systemClock, random: systemRandom, repeat: systemRepeat, reportError });

const starting = async (ports: Ports, use: (running: Running, errors: readonly unknown[], ports: Ports) => Promise<void>): Promise<void> => {
  const errors: unknown[] = [];
  const started = await attempt(ports, (error) => errors.push(error));
  if (started.kind === "Err") throw new Error(started.value.map(({ kind }) => kind).join());
  try {
    await use(started.value, errors, ports);
  } finally {
    await started.value.close();
  }
};

const hasIpv6Loopback = Object.values(networkInterfaces()).some((addresses) => addresses?.some(({ address }) => address === "::1"));

const form = ["Content-Type", "application/x-www-form-urlencoded"];

describe("node:http との変換", () => {
  it("重複した Authorization を捨てずに、invalid_request として拒否する", async () => {
    const { handler } = createProvider(["alice"]);
    const basic = `Basic ${Buffer.from(`basic:${credentials.basic}`).toString("base64")}`;
    await serving(handler, async (port) => {
      const body = new URLSearchParams({ grant_type: "authorization_code", code: "a".repeat(43), code_verifier: "a".repeat(43), redirect_uri: callback }).toString();
      const single = await exchangeRaw(port, "POST", "/token", ["Authorization", basic, ...form], body);
      const repeated = await exchangeRaw(port, "POST", "/token", ["Authorization", basic, "Authorization", basic, ...form], body);
      expect([single.body, repeated.body]).toEqual(['{"error":"invalid_grant"}', '{"error":"invalid_request"}']);
    }, issuer);
  });

  it("接続元のアドレスを送信元として渡し、X-Forwarded-For と Forwarded を使わない", async () => {
    const sources: string[] = [];
    await serving(async (_request, source) => {
      sources.push(source);
      return new Response(null);
    }, async (port) => {
      await exchangeRaw(port, "GET", "/", ["X-Forwarded-For", "192.0.2.1", "Forwarded", "for=192.0.2.2"]);
      expect(sources).toEqual(["127.0.0.1"]);
    });
  });

  it("複数の Set-Cookie を別々のヘッダーで返す", async () => {
    const cookies = ["a=1; Path=/", "b=2; Expires=Fri, 01 Jan 2027 00:00:00 GMT"];
    await serving(async () => {
      const headers = new Headers();
      for (const cookie of cookies) headers.append("set-cookie", cookie);
      return new Response(null, { status: 303, headers });
    }, async (port) => {
      const response = await exchangeRaw(port, "GET", "/", []);
      expect([response.status, response.headers["set-cookie"]]).toEqual([303, cookies]);
    });
  });

  it("URL を設定済みのオリジンで組み立て、Host の値と要求の絶対 URL を使わない", async () => {
    const urls: string[] = [];
    await serving(async (request) => {
      urls.push(request.url);
      return new Response(null);
    }, async (port) => {
      await exchangeRaw(port, "GET", "/path?q=1", ["X-Forwarded-Host", "attacker.test"]);
      await exchangeRaw(port, "GET", "//attacker.test/path", []);
      expect((await exchangeRaw(port, "GET", "https://attacker.test/path", [])).status).toBe(400);
      expect(urls).toEqual([`${providerOrigin(port)}/path?q=1`, `${providerOrigin(port)}//attacker.test/path`]);
    });
  });

  it("Request で表現できないメソッドを拒否する", async () => {
    await serving(async () => new Response(null), async (port) => {
      expect((await exchangeRaw(port, "TRACE", "/", [])).status).toBe(400);
    });
  });

  it("上限を超える本文に 413 を返し、後続の要求を処理する", async () => {
    const { handler } = createProvider();
    await serving(handler, async (port, errors) => {
      expect((await exchangeRaw(port, "POST", "/token", form, "a".repeat(8 * 1024 * 1024))).status).toBe(413);
      expect((await exchangeRaw(port, "GET", "/jwks", [])).status).toBe(200);
      expect(errors).toEqual([]);
    }, issuer);
  });

  it("上限に近い本文の POST /authorize を GET に移しても、ヘッダーの上限を超えない", async () => {
    const { handler } = createProvider();
    await serving(handler, async (port) => {
      const moved = await exchangeRaw(port, "POST", "/authorize", form, `state=${"(".repeat(64 * 1024 - 6)}`);
      expect(moved.status).toBe(303);
      const location = new URL(moved.headers.location ?? "");
      expect(location.href.length).toBeGreaterThan(190 * 1024);
      const cookie = Array.from({ length: 15 }, (_, index) => `c${index}=${"v".repeat(4000)}`).join("; ");
      expect((await exchangeRaw(port, "GET", `${location.pathname}${location.search}`, ["Cookie", cookie])).status).toBe(400);
    }, issuer);
  });

  it("上限を超えるヘッダーの要求を処理せず、431 の応答か接続の切断で拒否する", async () => {
    const handled: string[] = [];
    await serving(async (request) => {
      handled.push(request.url);
      return new Response(null);
    }, async (port) => {
      const refusal = await exchangeRaw(port, "GET", `/${"a".repeat(300 * 1024)}`, []).then(({ status }) => status, () => "切断");
      expect([431, "切断"]).toContain(refusal);
      expect(handled).toEqual([]);
    });
  });

  it("本文の途中で切断された要求を、エラーとして通知しない", async () => {
    const provider = createProvider();
    const progress = new EventEmitter();
    const [started, handled] = [once(progress, "started"), once(progress, "handled")];
    const reported = await serving(async (request, source) => {
      progress.emit("started");
      const response = await provider.handler(request, source);
      progress.emit("handled");
      return response;
    }, async (port, errors) => {
      const socket = connect({ host: "127.0.0.1", port, ca: certificate.cert, servername: "localhost" });
      socket.write("POST /token HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/x-www-form-urlencoded\r\nContent-Length: 100\r\n\r\ngrant_type=");
      await started;
      socket.destroy();
      await handled;
      return errors;
    }, issuer);
    expect([...provider.errors, ...reported]).toEqual([]);
  });
});

describe("TLS の証明書", () => {
  it("秘密鍵を所有者だけが読める権限で保存し、作成の後に削除する", async () => {
    const parent = join(directory, "recorded");
    const recorder = join(directory, "record-openssl");
    const modes = join(directory, "modes");
    await writeFile(recorder, `#!/bin/sh\nfor path in "$@"; do case "$path" in *tls.key) ls -ld "$path" "$(dirname "$path")" | cut -c1-10 > "${modes}";; esac; done\nexec openssl "$@"\n`, { mode: 0o700 });
    expect((await createCertificate(parent, recorder)).kind).toBe("Ok");
    expect((await readFile(modes, "utf8")).trim().split("\n")).toEqual(["drwx------", "-rw-------"]);
    expect(await readdir(parent)).toEqual([]);
  });

  it("同じ場所で同時に作成しても、それぞれの証明書を返す", async () => {
    const parent = join(directory, "parallel");
    const created = await Promise.all([1, 2, 3].map(() => createCertificate(parent)));
    expect(created.map(({ kind }) => kind)).toEqual(["Ok", "Ok", "Ok"]);
    expect(new Set(created.map((each) => (each.kind === "Ok" ? each.value.cert : ""))).size).toBe(3);
    expect(await readdir(parent)).toEqual([]);
  });

  it("openssl が無い場合と、openssl が失敗した場合を区別する", async () => {
    const other = join(directory, "other");
    expect(await createCertificate(other, join(directory, "missing"))).toEqual({ kind: "Err", value: "OpensslNotFound" });
    expect(await createCertificate(other, "false")).toEqual({ kind: "Err", value: "OpensslFailed" });
  });
});

describe("起動の設定", () => {
  it("引数、環境変数、既定値の順にポートを決める", () => {
    const environment = { SANIWA_OP_PORT: "9001", SANIWA_CLIENT_PORT: "9002" };
    expect(readPorts([], {})).toEqual({ kind: "Ok", value: { provider: 8443, client: 8444 } });
    expect(readPorts(["--op-port", "9443"], environment)).toEqual({ kind: "Ok", value: { provider: 9443, client: 9002 } });
  });

  it.each([
    [["--op-port", "0"], "InvalidPort"],
    [["--op-port", "65536"], "InvalidPort"],
    [["--client-port", "8443"], "SamePort"],
    [["--host", "0.0.0.0"], "UnknownArgument"],
  ])("使用できない引数を拒否する: %s", (args, failure) => {
    expect(readPorts(args, {})).toEqual({ kind: "Err", value: failure });
  });

  it("既定のポートを省略した表記にそろえる", () => {
    expect([providerOrigin(443), clientOrigin(443), clientOrigin(8444)]).toEqual(["https://localhost", "https://127.0.0.1", "https://127.0.0.1:8444"]);
  });
});

describe("エラーの通知", () => {
  it("エラーの文言を含めずに、種類と発生箇所を示す", () => {
    const description = describeError(Object.assign(new TypeError("値は hidden です\n  at hidden"), { code: "ERR_TEST", input: "hidden" }));
    expect(description).toMatch(/^TypeError \(ERR_TEST\)\n\s+at /u);
    expect(description).not.toContain("hidden");
  });
});

describe("TLS での待ち受け", () => {
  it("空きポートで OpenID Provider とクライアントを起動し、証明書を検証する通信でログインを完了する", async () => {
    await starting(await freePorts(), async ({ issuer: provider, application, user }, errors) => {
      const send = createHttpsSend(certificate.cert);
      const running = { provider: send, client: send, credentials: { username: user.username, password: user.password.reveal() } };
      const result = await logIn(running, createVisitor(running, { provider, client: application }));
      expect([result.url.href, result.page.title]).toEqual([`${application}/`, "ログイン結果"]);
      expect(errors).toEqual([]);
    });
  });

  it("起動の途中でも、接続を受け付けたリクエストには応答する", async () => {
    const ports = await freePorts();
    const answers = Promise.all([firstAnswer(ports.provider, "/jwks"), firstAnswer(ports.client, "/")]);
    await starting(ports, async () => expect(await answers).toEqual([200, 200]));
  });

  it.skipIf(!hasIpv6Loopback)("OpenID Provider は 127.0.0.1 と ::1 で、クライアントは 127.0.0.1 だけで待ち受ける", async () => {
    await starting(await freePorts(), async (_running, _errors, ports) => {
      const reachable = await Promise.all([ports.provider, ports.client].flatMap((port) => ["127.0.0.1", "::1"].map((host) => canConnect(host, port))));
      expect(reachable).toEqual([true, true, true, false]);
    });
  });

  const addresses = hasIpv6Loopback ? (["127.0.0.1", "::1"] as const) : (["127.0.0.1"] as const);
  it.each(addresses)("%s のポートが使用中なら、起動を失敗にして、ほかの待ち受けも終了する", async (address) => {
    const ports = await freePorts();
    const occupying = createServer().listen(ports.provider, address);
    await once(occupying, "listening");
    try {
      expect(await attempt(ports)).toEqual({ kind: "Err", value: [{ kind: "AddressInUse", address, port: ports.provider }] });
      const others = [["127.0.0.1", ports.client], ...(address === "::1" ? [["127.0.0.1", ports.provider] as const] : [])] as const;
      for (const [host, port] of others) expect(await canConnect(host, port)).toBe(false);
    } finally {
      occupying.close();
      await once(occupying, "close");
    }
  });

  it.each(["EADDRNOTAVAIL", "EAFNOSUPPORT"])("IPv6 のループバックが無ければ、127.0.0.1 だけで待ち受ける: %s", async (code) => {
    const original = Server.prototype.listen;
    const spy = vi.spyOn(Server.prototype, "listen").mockImplementation(function (this: Server, ...args: unknown[]): Server {
      if (args[1] !== "::1") return Reflect.apply(original, this, args);
      process.nextTick(() => this.emit("error", Object.assign(new Error("listen"), { code })));
      return this;
    });
    try {
      await starting(await freePorts(), async (_running, _errors, ports) => {
        expect(await Promise.all(["127.0.0.1", "::1"].map((host) => canConnect(host, ports.provider)))).toEqual([true, false]);
      });
    } finally {
      spy.mockRestore();
    }
  });

  it("10秒ごとに期限切れの記録を削除し、削除の失敗を通知し、待ち受けと一緒に停止する", async () => {
    const repeated: { readonly run: () => void; readonly interval: number }[] = [];
    let stopped = 0;
    const repeat: Repeat = (run, interval) => {
      repeated.push({ run, interval });
      return () => { stopped += 1; };
    };
    const errors: unknown[] = [];
    let clock = systemClock;
    const started = await startServers({
      ports: await freePorts(), certificate, clock: () => clock(), random: systemRandom, repeat, reportError: (error) => errors.push(error),
    });
    if (started.kind === "Err") throw new Error(started.value.map(({ kind }) => kind).join());
    try {
      expect(repeated.map(({ interval }) => interval)).toEqual([10]);
      repeated[0]?.run();
      expect(errors).toEqual([]);
      const broken = new Error("clock");
      clock = () => { throw broken; };
      repeated[0]?.run();
      expect(errors).toEqual([broken]);
      expect(stopped).toBe(0);
    } finally {
      await started.value.close();
    }
    expect(stopped).toBe(1);
  });

  it("待ち受けに失敗したときは、定期的な削除を始めない", async () => {
    const ports = await freePorts();
    const occupying = createServer().listen(ports.provider, "127.0.0.1");
    await once(occupying, "listening");
    const repeat = vi.fn<Repeat>(() => () => undefined);
    try {
      const started = await startServers({ ports, certificate, clock: systemClock, random: systemRandom, repeat, reportError: () => undefined });
      expect([started.kind, repeat.mock.calls.length]).toEqual(["Err", 0]);
    } finally {
      occupying.close();
      await once(occupying, "close");
    }
  });

  it("定期実行は、プロセスの終了を妨げない", async () => {
    const timer = pathToFileURL(join(import.meta.dirname, "../examples/typescript-op/host/timer.ts")).href;
    const program = `import { systemRepeat } from ${JSON.stringify(timer)}; systemRepeat(() => undefined, 3600);`;
    const exited = await promisify(execFile)(process.execPath, ["--input-type=module", "-e", program], { timeout: 20_000 });
    expect(exited.stdout).toBe("");
  });

  it("定期実行は、止めるまで指定した秒数ごとに処理を呼び出す", () => {
    vi.useFakeTimers();
    try {
      const run = vi.fn();
      const stop = systemRepeat(run, int(10));
      vi.advanceTimersByTime(9_999);
      expect(run).toHaveBeenCalledTimes(0);
      vi.advanceTimersByTime(10_001);
      expect(run).toHaveBeenCalledTimes(2);
      stop();
      vi.advanceTimersByTime(60_000);
      expect(run).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("TLS の接続を終えていない通信があっても、待ち受けをすぐに終了する", async () => {
    const listening = await listen({
      certificate, addresses: clientAddresses, port: 0, originOf: clientOrigin, handler: async () => new Response(null), reportError: () => undefined,
    });
    if (listening.kind === "Err") throw new Error(listening.value.kind);
    const socket = connectTcp(listening.value.port, "127.0.0.1");
    socket.on("error", () => undefined);
    await once(socket, "connect");
    await setTimeout(50);
    const closed = await Promise.race([listening.value.close().then(() => "closed"), setTimeout(2000, "waiting")]);
    socket.destroy();
    expect(closed).toBe("closed");
  });

  it("登録していない証明書のサーバーへの通信を拒否する", async () => {
    const other = await createCertificate(join(directory, "untrusted"));
    if (other.kind === "Err") throw new Error(other.value);
    await serving(async () => new Response(null), async (port) => {
      await expect(createHttpsSend(other.value.cert)(new Request(`${providerOrigin(port)}/`))).rejects.toThrow();
    });
  });
});
