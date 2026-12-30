import { spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { createPrivateKey, createPublicKey, verify } from "node:crypto";
import type { webcrypto } from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { createInterface } from "node:readline";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { rs256Signer } from "../../../generated/typescript/jose.ts";
import { digestOf } from "../../../generated/typescript/std.ts";
import { key } from "../../../src/eval/eval.ts";
import { callback, httpKeys, httpScenarios, observeHttp, referenceServer } from "../http-cases.ts";
import type { HttpScenario, HttpStep } from "../http-cases.ts";

type Given = {
  readonly ask: (requests: readonly { readonly fn: string; readonly args: readonly unknown[] }[]) => readonly string[];
  readonly classes: string;
  readonly dir: string;
};

const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"; // RFC 7636 Appendix B
const challenge = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
const secret = "secret-of-client-1-abcdefghijklmnopqrstuvwx";
const now = 1_800_000_000;
const form = "application/x-www-form-urlencoded";
const standard = { response_type: "code", client_id: "c1", redirect_uri: callback, scope: "openid profile", state: "a b&c=d", nonce: "n-0S6", code_challenge: challenge, code_challenge_method: "S256" };
type Changes = Readonly<Record<string, string | undefined>>;
const encoded = (values: Changes): string => new URLSearchParams(Object.entries(values).filter((x): x is [string, string] => x[1] !== undefined)).toString();
const query = (changed: Changes = {}): string => encoded({ ...standard, ...changed });
const exchangeBody = (code: string, changed: Changes = {}): string => encoded({ grant_type: "authorization_code", code, redirect_uri: callback, code_verifier: verifier, ...changed });
const basicOf = (text: string): string => `Basic ${Buffer.from(text).toString("base64")}`;
const basic = (id: string, password: string): string => basicOf(`${encodeURIComponent(id)}:${encodeURIComponent(password)}`);

type Answer = { readonly status: number; readonly headers: Headers; readonly body: string };
const locationOf = (answer: Answer): URL => new URL(answer.headers.get("location") ?? "about:blank");
const redirectErrorOf = (answer: Answer): string | null => locationOf(answer).searchParams.get("error");
const requestIdOf = (answer: Answer): string => (JSON.parse(answer.body) as { readonly requestId: string }).requestId;
const cookieOf = (answer: Answer): string => (answer.headers.get("set-cookie") ?? "").split(";")[0] ?? "";

/** java.net.URI で読めないリクエストターゲット。JDK のサーバーが、プラグインに渡さずに 400 を返す */
const refusedByJdk = (target: string): boolean => /%(?![0-9a-f]{2})/iu.test(target) || target.startsWith("//");
const targetPath = (target: string): string => `/test/target/${Buffer.from(target).toString("base64url")}`;

// JDK のサーバーが届けないか、変えてから届けるリクエストだけを、検査用のパスを通してプラグインに渡す
const deliverable = (step: HttpStep): HttpStep => {
  const headers = step.headers.map(([name, value]) => [name, value.trim().replaceAll("\t", "\\t")] as const);
  const changed = refusedByJdk(step.target) || headers.some(([, value]) => value.includes("\\t"));
  return step.front !== true && changed ? { ...step, target: targetPath(step.target), headers } : step;
};
const deliverableScenarios: readonly HttpScenario[] = httpScenarios.map((x) => ({ ...x, steps: x.steps.map(deliverable) }));

export const describeHttp = ({ ask, classes, dir }: Given): void => {
  const keys = httpKeys();
  const servers: ChildProcess[] = [];
  const ports = new Map<string, number>();
  const start = async (name: string, args: readonly string[]): Promise<void> => {
    const env = { ...process.env, SANIWA_HTTP_KEY: path.join(dir, "current.pem"), SANIWA_HTTP_RETIRED: path.join(dir, "retired.pem") };
    const options = ["-Dstderr.encoding=UTF-8", "-Xmx512m", "-XX:ActiveProcessorCount=2", "-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", "-classpath", classes];
    const server = spawn("java", [...options, "OpServer", ...args], { env, stdio: ["pipe", "pipe", "pipe"] });
    servers.push(server);
    let messages = "";
    server.stderr.on("data", (chunk: Buffer) => void (messages += chunk.toString()));
    const port = await new Promise<string>((resolve, reject) => {
      createInterface({ input: server.stdout }).once("line", resolve);
      server.once("error", reject);
      server.once("exit", () => reject(new Error(`サーバーを起動できません\n${messages}`)));
    });
    ports.set(name, Number(port));
  };
  const portOf = (name: string): number => {
    const port = ports.get(name);
    if (port === undefined) throw new Error(`サーバー ${name} がありません`);
    return port;
  };

  describe("HTTP のプラグイン", () => {
    beforeAll(async () => {
      fs.writeFileSync(path.join(dir, "current.pem"), keys.current);
      fs.writeFileSync(path.join(dir, "retired.pem"), keys.retired);
      await start("メモリ", []);
      await start("SQLite", [process.execPath, path.join(import.meta.dirname, "..", "sqlite-bridge.ts"), path.join(dir, "op.db")]);
    });
    afterAll(async () => {
      // 標準入力が閉じると、サーバーも、その子の SQLite のプロセスも終わる
      await Promise.all(servers.map((server) => (server.exitCode !== null || server.signalCode !== null ? undefined : new Promise((resolve) => {
        server.once("exit", resolve);
        server.stdin?.end();
      }))));
    });

    describe.each(["メモリ", "SQLite"])("ソケット越しの検査 (%s)", (name) => {
      const send = async (method: string, target: string, headers: Readonly<Record<string, string>> = {}, body?: string): Promise<Answer> => {
        const response = await fetch(`http://127.0.0.1:${portOf(name)}${target}`, { method, headers, redirect: "manual", ...(body === undefined ? {} : { body }) });
        return { status: response.status, headers: response.headers, body: await response.text() };
      };
      const get = (target: string, cookie?: string): Promise<Answer> => send("GET", target, cookie === undefined ? {} : { cookie });
      const authorize = (search: string): Promise<Answer> => get(`/authorize?${search}`);
      const post = (target: string, body: string, headers: Readonly<Record<string, string>> = {}): Promise<Answer> => send("POST", target, { "content-type": form, ...headers }, body);
      const act = (action: string, requestId: string, cookie: string): Promise<Answer> => send("POST", `/screen/${action}/${requestId}/alice`, cookie === "" ? {} : { cookie });
      const reset = async (config: string): Promise<Answer> => send("POST", `/test/reset/${config}`);
      const errors = async (): Promise<string> => (await send("POST", "/test/errors")).body;

      /** ログインと同意を済ませて、認可応答を得る */
      const signIn = async (changed: Changes = {}): Promise<{ readonly answer: Answer; readonly cookie: string }> => {
        const first = await authorize(query(changed));
        const [cookie, id] = [cookieOf(first), requestIdOf(first)];
        const login = await act("login", id, cookie);
        return { answer: login.status === 303 ? login : await act("consent", id, cookie), cookie };
      };
      const issue = async (changed: Changes = {}): Promise<string> => locationOf((await signIn(changed)).answer).searchParams.get("code") ?? "";

      beforeEach(async () => {
        expect((await reset("root")).status).toBe(204);
      });

      it("メタデータの取得から、ID Token の署名の検証まで通る", async () => {
        const discovery = await get("/.well-known/openid-configuration");
        expect(discovery.headers.get("content-type")).toBe("application/json");
        const metadata = JSON.parse(discovery.body) as Readonly<Record<string, string>>;
        expect(metadata).toEqual({
          issuer: "https://op.example",
          authorization_endpoint: "https://op.example/authorize",
          token_endpoint: "https://op.example/token",
          userinfo_endpoint: "https://op.example/userinfo",
          jwks_uri: "https://op.example/jwks",
          scopes_supported: ["address", "email", "openid", "phone", "profile"],
          claims_supported: [
            "address", "birthdate", "email", "email_verified", "family_name", "gender", "given_name", "locale", "middle_name", "name", "nickname",
            "phone_number", "phone_number_verified", "picture", "preferred_username", "profile", "sub", "updated_at", "website", "zoneinfo",
          ],
          response_types_supported: ["code"],
          response_modes_supported: ["query"],
          grant_types_supported: ["authorization_code"],
          subject_types_supported: ["public"],
          id_token_signing_alg_values_supported: ["RS256"],
          token_endpoint_auth_methods_supported: ["client_secret_basic", "client_secret_post", "none"],
          code_challenge_methods_supported: ["S256"],
          prompt_values_supported: ["consent", "create", "login", "none", "select_account"],
          request_parameter_supported: false,
          request_uri_parameter_supported: false,
          authorization_response_iss_parameter_supported: true,
        });
        const pathOf = (field: string): string => new URL(metadata[field] ?? "").pathname;

        const first = await get(`${pathOf("authorization_endpoint")}?${query()}`);
        expect(first.status).toBe(200);
        expect(first.headers.get("set-cookie")).toMatch(/^__Host-op_browser=[A-Za-z0-9_-]{43}; Path=\/; Secure; HttpOnly; SameSite=Lax$/u);
        expect(JSON.parse(first.body)).toMatchObject({ operation: "Login" });
        const login = await act("login", requestIdOf(first), cookieOf(first));
        expect(JSON.parse(login.body)).toMatchObject({ operation: "Consent" });
        const redirected = await act("consent", requestIdOf(first), cookieOf(first));
        expect([redirected.status, redirected.headers.get("cache-control"), redirected.headers.get("referrer-policy")]).toEqual([303, "no-store", "no-referrer"]);
        const location = locationOf(redirected);
        expect(location.origin + location.pathname).toBe(callback);
        expect([location.searchParams.get("state"), location.searchParams.get("iss"), location.searchParams.get("error")]).toEqual(["a b&c=d", "https://op.example", null]);

        const exchange = (): Promise<Answer> => post(pathOf("token_endpoint"), exchangeBody(location.searchParams.get("code") ?? ""), { authorization: basic("c1", secret) });
        const exchanged = await exchange();
        expect([exchanged.status, exchanged.headers.get("cache-control"), exchanged.headers.get("pragma")]).toEqual([200, "no-store", "no-cache"]);
        const tokens = JSON.parse(exchanged.body) as Readonly<Record<string, string>>;
        expect(Object.keys(tokens).sort()).toEqual(["access_token", "expires_in", "id_token", "scope", "token_type"]);
        expect(tokens).toMatchObject({ token_type: "Bearer", expires_in: 120, scope: "openid profile" });

        const userInfo = await send("GET", pathOf("userinfo_endpoint"), { authorization: `Bearer ${tokens["access_token"]}` });
        expect([userInfo.status, userInfo.headers.get("content-type"), userInfo.headers.get("cache-control")]).toEqual([200, "application/json", "no-store"]);
        expect(userInfo.body).toBe('{"sub":"alice","name":"Alice \u{1f600} <a>&\u2028","updated_at":1700000000}');

        // 検証は、実装の verify を使わず、公開された鍵だけで行う
        const { keys: published } = JSON.parse((await get(pathOf("jwks_uri"))).body) as { readonly keys: readonly (webcrypto.JsonWebKey & { readonly kid: string })[] };
        const [head = "", payload = "", signature = ""] = (tokens["id_token"] ?? "").split(".");
        const { alg, kid } = JSON.parse(Buffer.from(head, "base64url").toString()) as { readonly alg: string; readonly kid: string };
        expect(alg).toBe("RS256");
        const jwk = published.find((k) => k.kid === kid);
        if (jwk === undefined) throw new Error("署名の鍵が公開されていません");
        expect(verify("sha256", Buffer.from(`${head}.${payload}`), createPublicKey({ key: jwk, format: "jwk" }), Buffer.from(signature, "base64url"))).toBe(true);
        expect(JSON.parse(Buffer.from(payload, "base64url").toString())).toEqual({ iss: metadata["issuer"], sub: "alice", aud: "c1", exp: now + 3600, iat: now, auth_time: now, nonce: "n-0S6" });

        const replayed = await exchange();
        expect([replayed.status, replayed.body]).toEqual([400, '{"error":"invalid_grant"}']);
      });

      it("2回目の認可リクエストは、画面を出さずにコードを返す", async () => {
        const { cookie } = await signIn();
        const again = await get(`/authorize?${query({ prompt: "none", state: undefined })}`, cookie);
        expect([again.status, again.headers.get("set-cookie")]).toEqual([303, null]);
        expect([...locationOf(again).searchParams.keys()]).toEqual(["code", "iss"]);
      });

      it("本文が上限を超えれば 413 を返す", async () => {
        const answer = await post("/token", "a".repeat(70_000));
        expect([answer.status, answer.body]).toEqual([413, "Content Too Large"]);
      });

      const errorAt = async (target: string): Promise<string | null> => {
        const answer = await get(target);
        expect(answer.status, target).toBe(303);
        expect(answer.headers.get("location")?.startsWith(`${callback}?`), target).toBe(true);
        expect([locationOf(answer).searchParams.get("code"), locationOf(answer).searchParams.get("iss")]).toEqual([null, "https://op.example"]);
        return redirectErrorOf(answer);
      };
      const errorOf = (search: string): Promise<string | null> => errorAt(`/authorize?${search}`);

      it("client_id か redirect_uri が無いか、重複するか、登録と違えば、リダイレクトしない", async () => {
        const searches = [
          query({ client_id: undefined }), query({ client_id: "" }), query({ client_id: "unknown" }), `${query()}&client_id=c1`,
          query({ redirect_uri: undefined }), query({ redirect_uri: "https://attacker.example/callback" }), `${query()}&redirect_uri=${encodeURIComponent(callback)}`,
          query({ redirect_uri: "javascript:alert(1)" }), query({ redirect_uri: `${callback}/../x` }),
        ];
        for (const search of searches) {
          const answer = await authorize(search);
          expect([answer.status, answer.headers.get("location")], search).toEqual([400, null]);
        }
      });

      it("パラメーターの誤りを、対応するエラーで返す", async () => {
        const cases: readonly (readonly [Changes, string])[] = [
          [{ response_type: undefined }, "invalid_request"],
          [{ response_type: "token" }, "unsupported_response_type"],
          [{ scope: undefined }, "invalid_scope"],
          [{ scope: "profile" }, "invalid_scope"],
          [{ code_challenge_method: undefined }, "invalid_request"],
          [{ code_challenge_method: "plain" }, "invalid_request"],
          [{ code_challenge: undefined }, "invalid_request"],
          [{ code_challenge: "short" }, "invalid_request"],
          [{ request: "x" }, "request_not_supported"],
          [{ request_uri: "https://client.example/request" }, "request_uri_not_supported"],
          [{ response_mode: "fragment" }, "invalid_request"],
          [{ max_age: "-1" }, "invalid_request"],
          [{ id_token_hint: "x.y.z" }, "invalid_request"],
          [{ nonce: "n".repeat(513) }, "invalid_request"],
          [{ prompt: "none" }, "login_required"],
          [{ prompt: "none login" }, "invalid_request"],
        ];
        for (const [changed, error] of cases) expect(await errorOf(query(changed)), JSON.stringify(changed)).toBe(error);
      });

      it("重複したパラメーターと、読めないパラメーターを拒否する", async () => {
        for (const added of ["&nonce=other", "&unknown=1&unknown=1", "&%ff=1", "&nonce="]) expect(await errorOf(`${query()}${added}`), added).toBe("invalid_request");
        expect(await errorAt(targetPath(`/authorize?${query()}&display=%zz`))).toBe("invalid_request");
        const repeated = locationOf(await authorize(`${query()}&state=second`)).searchParams;
        expect([repeated.get("error"), repeated.has("state")]).toEqual(["invalid_request", false]);
      });

      it("知らないパラメーターと、値の無いパラメーターを無視する", async () => {
        expect((await authorize(`${query()}&unknown=1&max_age=&request=&response_mode=query`)).status).toBe(200);
      });

      it("上限を超える max_age も受け付ける", async () => {
        for (const max_age of ["2592000", "9".repeat(400)]) expect((await authorize(query({ max_age }))).status).toBe(200);
      });

      it("redirect_uri にあるクエリを残す", async () => {
        await reset("query");
        const answer = await authorize(query({ redirect_uri: `${callback}?tenant=1`, prompt: "none" }));
        expect(answer.headers.get("location")).toMatch(/^https:\/\/client\.example\/callback\?tenant=1&error=login_required&/u);
      });

      it("POST は、同じパラメーターの GET に変える", async () => {
        const posted = await post("/authorize", `${query()}&x=#\r\n日`);
        expect([posted.status, posted.headers.get("location")]).toEqual([303, `/authorize?${query()}&x=%23%0D%0A%E6%97%A5`]);
        expect((await get(posted.headers.get("location") ?? "")).status).toBe(200);
        expect((await send("POST", "/authorize", { "content-type": "text/plain" }, query())).status).toBe(415);
        const refused = await send("PUT", "/authorize");
        expect([refused.status, refused.headers.get("allow")]).toEqual([405, "GET, POST"]);
      });

      it("id_token_hint のアカウントと異なるログインを拒否し、ほかの鍵で署名した値を拒否する", async () => {
        const hintFrom = (pem: string, claims: object): Promise<string> => rs256Signer(createPrivateKey(pem)).sign({ iss: "https://op.example", ...claims });
        const first = await authorize(query({ id_token_hint: await hintFrom(keys.current, { sub: "bob", exp: 1 }) }));
        expect(first.status).toBe(200);
        expect(redirectErrorOf(await act("login", requestIdOf(first), cookieOf(first)))).toBe("login_required");
        expect(await errorOf(query({ id_token_hint: await hintFrom(keys.other, { sub: "alice" }) }))).toBe("invalid_request");
        expect(await errorOf(query({ id_token_hint: await hintFrom(keys.current, { sub: "alice", iss: "https://other.example" }) }))).toBe("invalid_request");
      });

      it("操作は、認可リクエストを始めたブラウザだけが行える", async () => {
        const [mine, other] = [await authorize(query()), await authorize(query())];
        const id = requestIdOf(mine);
        const attempt = async (requestId: string, cookie: string): Promise<readonly unknown[]> => {
          const answer = await act("login", requestId, cookie);
          return [answer.status, answer.body];
        };
        expect(await attempt(id, cookieOf(other))).toEqual([403, "WrongBrowser"]);
        expect(await attempt(id, "")).toEqual([403, "WrongBrowser"]);
        expect(await attempt("unknown", cookieOf(mine))).toEqual([403, "UnknownRequest"]);
        expect(redirectErrorOf(await act("cancel", id, cookieOf(mine)))).toBe("access_denied");
      });

      const tokenErrorOf = (answer: Answer): readonly unknown[] => {
        expect([answer.headers.get("cache-control"), answer.headers.get("content-type")]).toEqual(["no-store", "application/json"]);
        expect(answer.headers.get("www-authenticate")).toBe(answer.status === 401 ? 'Basic realm="op", charset="UTF-8"' : null);
        return [answer.status, (JSON.parse(answer.body) as { readonly error: string }).error];
      };
      const authorization = basic("c1", secret);

      it("クライアントの認証の失敗は、どの方法でも 401 と invalid_client にする", async () => {
        const code = await issue();
        const failures: readonly (readonly [string, Readonly<Record<string, string>>])[] = [
          ...[basic("c1", "wrong"), basic("c1", "w".repeat(43)), basic("unknown", secret), "Basic !!!", basicOf("c1"), basicOf("c1:%zz"), "Bearer token"].map((value) => [exchangeBody(code), { authorization: value }] as const),
          [exchangeBody(code), {}],
          [exchangeBody(code, { client_id: "c1" }), {}],
          [exchangeBody(code, { client_id: "c1", client_secret: secret }), {}],
        ];
        for (const [body, headers] of failures) expect(tokenErrorOf(await post("/token", body, headers)), JSON.stringify([body, headers])).toEqual([401, "invalid_client"]);
        // 失敗しても、コードは使える
        expect((await post("/token", exchangeBody(code), { authorization })).status).toBe(200);
      });

      it("形式の誤りと、対応しない grant_type を拒否する", async () => {
        const code = await issue();
        const cases: readonly (readonly [string, string, Readonly<Record<string, string>>?])[] = [
          [`${exchangeBody(code)}&code=${code}`, "invalid_request"],
          [`${exchangeBody(code)}&x=%zz`, "invalid_request"],
          [exchangeBody(code, { client_id: "c1", client_secret: secret }), "invalid_request"],
          [exchangeBody(code, { client_id: "c2" }), "invalid_request"],
          [exchangeBody(code, { redirect_uri: undefined }), "invalid_request"],
          [exchangeBody(code, { code: undefined }), "invalid_request"],
          [exchangeBody(code, { grant_type: undefined }), "invalid_request"],
          [exchangeBody(code, { grant_type: "refresh_token" }), "unsupported_grant_type"],
          [exchangeBody(code), "invalid_request", { "content-type": "application/json" }],
          [exchangeBody("u".repeat(43)), "invalid_grant"],
          [exchangeBody(code, { code_verifier: verifier.replace("d", "e") }), "invalid_grant"],
          [exchangeBody(code, { code_verifier: undefined }), "invalid_grant"],
          [exchangeBody(code, { redirect_uri: `${callback}/` }), "invalid_grant"],
        ];
        for (const [body, error, headers] of cases) expect(tokenErrorOf(await post("/token", body, { authorization, ...headers })), body).toEqual([400, error]);
        const got = await get("/token");
        expect([got.status, got.headers.get("allow")]).toEqual([405, "POST"]);
        expect((await post("/token", exchangeBody(code, { client_id: "c1" }), { authorization })).status).toBe(200);
      });

      it("Basic の識別子と秘密を、form の符号化で復号する", async () => {
        await reset("encoded");
        const [id, password] = ["c:1 é", `id-${"1".padStart(40, "0")}`];
        const code = await issue({ client_id: id });
        const plus = basicOf(`${encodeURIComponent(id).replaceAll("%20", "+")}:${encodeURIComponent(password).replace(/^./u, (c) => `%${c.charCodeAt(0).toString(16)}`)}`);
        expect((await post("/token", exchangeBody(code), { authorization: plus })).status).toBe(200);
      });

      it("失敗の応答と記録に、秘密も理由も出さない", async () => {
        const code = await issue();
        const wrong = "wrong-secret-value";
        const answer = await post("/token", exchangeBody(code), { authorization: basic("c1", wrong) });
        expect(JSON.stringify([...answer.headers])).not.toContain(wrong);
        expect(answer.body).toBe('{"error":"invalid_client"}');
        expect(await errors()).toBe("");

        await reset("broken");
        const failed = await post("/token", exchangeBody(code), { authorization });
        expect([failed.status, failed.body, failed.headers.get("cache-control")]).toEqual([500, "Internal Server Error", "no-store"]);
        expect(await errors()).toBe("java.lang.IllegalStateException: 接続先 db.internal に失敗");
        // 画面での操作の失敗は、呼び出し元に例外で伝わり、アダプターが同じように隠す
        const acted = await act("login", "x", `__Host-op_browser=${"a".repeat(43)}`);
        expect([acted.status, acted.body]).toEqual([500, "Internal Server Error"]);
      });

      it("保存する状態: 認可コード、アクセストークン、Cookie の値、client_secret を、平文で残さない", async () => {
        expect((await reset("random")).status).toBe(204);
        const { answer, cookie } = await signIn();
        const code = locationOf(answer).searchParams.get("code") ?? "";
        const exchanged = JSON.parse((await post("/token", exchangeBody(code), { authorization })).body) as { readonly access_token: string };
        const plain = [code, exchanged.access_token, cookie.split("=")[1] ?? "", secret];
        for (const value of plain) expect(value).toHaveLength(43);
        // 保存した値を読まれても、その値では認証できない
        expect((await send("GET", "/userinfo", { authorization: `Bearer ${exchanged.access_token}` })).status).toBe(200);
        expect((await send("GET", "/userinfo", { authorization: `Bearer ${digestOf(exchanged.access_token)}` })).status).toBe(401);
        expect((await post("/token", exchangeBody(code), { authorization: basic("c1", digestOf(secret)) })).status).toBe(401);
        // 設定と状態の文字列のほかに、保存先のファイルも、そのまま読む
        const files = name === "SQLite" ? fs.readdirSync(dir).filter((x) => x.startsWith("op.db")).map((x) => fs.readFileSync(path.join(dir, x), "latin1")) : [];
        const shown = (await send("POST", "/test/stored")).body;
        const stored = [shown, ...files].join("\n");
        expect(shown).toContain(digestOf(secret));
        expect(stored).toContain(digestOf(code));
        expect(stored).toContain(digestOf(exchanged.access_token));
        expect(stored).toContain(digestOf(plain[2] ?? ""));
        for (const value of plain) expect(stored).not.toContain(value);
      });

      it("発行者とエンドポイントにパスがあれば、メタデータのパスもそれに従う", async () => {
        await reset("tenant");
        const metadata = await get("/tenant/.well-known/openid-configuration");
        expect(JSON.parse(metadata.body)).toMatchObject({ issuer: "https://login.example/tenant", token_endpoint: "https://login.example/tenant/token", userinfo_endpoint: "https://login.example/tenant/userinfo" });
        expect((await get("/.well-known/openid-configuration")).status).toBe(404);
      });

      it("パスが重なるエンドポイントでは起動しない", async () => {
        const answer = await reset("colliding");
        expect([answer.status, answer.body]).toEqual([400, "エンドポイントのパスが重なっています"]);
      });

      it("同じ生のリクエストに、TypeScript の実装と同じ応答を返す", async () => {
        const reference = await referenceServer(keys);
        try {
          const expected = await observeHttp(reference.port, keys);
          expect(await observeHttp(portOf(name), keys, deliverableScenarios)).toEqual(expected);
        } finally {
          await reference.close();
        }
      });
    });

    // JDK のサーバーに合わせて変えたリクエストが、必要なものだけであることも確かめる
    it("JDK のサーバーが先に拒否するリクエストターゲットには、400 を返す", async () => {
      const targets = httpScenarios.flatMap((x) => x.steps).filter((x) => x.front !== true && refusedByJdk(x.target)).map((x) => x.target);
      expect(targets.length).toBeGreaterThan(5);
      expect(targets.length).toBeLessThan(12);
      for (const target of targets) {
        const response = await exchange(portOf("メモリ"), Buffer.from(`GET ${target} HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n`));
        expect(response, target).toMatch(/^HTTP\/1\.1 400 /u);
        expect(response, target).not.toMatch(/^(?:location|set-cookie):|exception|saniwa/imu);
      }
    });

    it("UTF-8 でない本文を、TypeScript の実装と同じ置換文字にする", async () => {
      await exchange(portOf("メモリ"), Buffer.from("POST /test/reset/root HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n"));
      const bytes = [0x41, 0x80, 0x8f, 0x90, 0x9f, 0xa0, 0xbf, 0xc1, 0xc2, 0xdf, 0xe0, 0xe1, 0xed, 0xee, 0xf0, 0xf1, 0xf4, 0xf5];
      const three = bytes.flatMap((a) => bytes.flatMap((b) => bytes.flatMap((c) => [a, b, c, 0x26])));
      const four = bytes.slice(10).flatMap((a) => bytes.flatMap((b) => [0x80, 0xbf, 0x41].flatMap((c) => bytes.flatMap((d) => [a, b, c, d, 0x26]))));
      for (const body of [three, four].map((x) => Buffer.from(x))) {
        const head = `POST /authorize HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\nContent-Type: ${form}\r\nContent-Length: ${body.length}\r\n\r\n`;
        const response = await exchange(portOf("メモリ"), Buffer.concat([Buffer.from(head), body]));
        const location = /^location: \/authorize\?(.*)$/imu.exec(response)?.[1];
        expect(location?.split("&"), response.slice(0, 300)).toEqual(encodeURIComponent(body.toString("utf8")).replaceAll("%26", "&").split("&"));
      }
    });

    const scenarios = [
      ["published", "公開する鍵の組に、秘密の値を含めない"],
      ["rotated", "鍵を替えても、前の鍵で署名した ID Token を検証できる"],
      ["forged", "改ざんした値と、alg を変えた値を拒否する"],
      ["keys", "短い鍵と、RS256 で使えない種類の鍵では起動しない"],
      ["algorithm", "メタデータに無いアルゴリズムと、条件に反する設定では起動しない"],
      ["messages", "リクエストと応答を文字列にしても、秘密を出さない"],
    ] as const;
    let found: readonly string[] = [];
    beforeAll(() => void (found = ask(scenarios.map(([name]) => ({ fn: "$http", args: [name] })))));
    it.each(scenarios.map(([, title], i) => [title, i] as const))("%s", (_title, i) => {
      expect(found[i]).toBe(key({ kind: "list", items: [] }));
    });

    it("JSON.parse と同じ文字列だけを読む", () => {
      const readable = [
        "{}", " {\"a\" : [ 1 , -2,\t0 ] ,\n\"b\":{ } } ", "null", "[null,true,false]", '"\\u3042\\n\\/\\""', '"\\ud83d\\ude00"', '"\\ud800"', '{"a":1,"a":2}', "[]", "-0.5", "9007199254740991",
      ];
      const broken = [
        "", " ", "{", "[1,]", "{,}", '{"a"}', '{"a":}', "{a:1}", "'a'", "01", "+1", "1.", ".5", "1e", "-", "NaN", "tru", "nul", '"\n"', '"\\x"', '"\\u12"', '"a', "1 2", "[1}", "\ufeff{}", "\u00a01", "1\u000b",
      ];
      const texts = [...readable, ...broken];
      const expected = texts.map((text) => {
        try {
          return JSON.stringify(JSON.parse(text));
        } catch {
          return "null: 読めない";
        }
      });
      const actual = ask([{ fn: "$json", args: texts }]);
      // 読めない値は、JSON の null と区別する
      expect(actual).toEqual([key({ kind: "list", items: expected })]);
    });

    it("エンドポイントのパスを、URL の標準のとおりに求める", () => {
      const uris = ["", "/", "/a//b", "/a/./b", "/a/../b", "/../a", "/a/b/..", "/a/.", "/a/%2E%2e/b", "/a/%2e", "/a/..b", "/a/...", "/%41", "/a;b=1,2/c", "//x"].map((x) => `https://op.example${x}`);
      expect(ask(uris.map((uri) => ({ fn: "$path", args: [uri, new URL(uri).pathname] })))).toEqual(uris.map(() => key(200)));
    });
  });
};

const exchange = (port: number, bytes: Buffer): Promise<string> =>
  new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const socket = net.connect(port, "127.0.0.1", () => socket.write(bytes));
    socket.on("data", (chunk: Buffer) => void chunks.push(chunk));
    socket.on("end", () => resolve(Buffer.concat(chunks).toString("latin1")));
    socket.on("error", reject);
  });
