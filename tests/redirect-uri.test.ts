import { describe, expect, it } from "vitest";
import { redirectRepresentatives, schemeRepresentatives, uriPartsTable } from "../models/session/abstractions.ts";
import { sessionModule } from "../models/session/index.ts";
import { mutants } from "../models/session/mutants.ts";
import { evaluateExpr, evaluateFn, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import { evaluateRuleSet, Findings, RuleDefinitions } from "../src/eval/findings.ts";
import { ConstraintId } from "../src/ir/name.ts";

const tag = (name: string, payload?: Value): Value =>
  payload === undefined ? { kind: "variant", tag: name } : { kind: "variant", tag: name, payload };
const set = (...items: readonly Value[]): Value => ({ kind: "set", items });
const record = (fields: Readonly<Record<string, Value>>): Value => ({ kind: "record", fields });

type Declared = "Web" | "Native" | undefined;

const registration = (declared: Declared, uris: readonly string[]): Value =>
  record({
    applicationType: declared === undefined ? tag("None") : tag("Some", tag(declared)),
    clientType: tag("Public"),
    tokenEndpointAuthMethod: tag("Some", tag("None")),
    redirectUris: set(...uris),
  });

const findingsOf = (declared: Declared, uris: readonly string[]) => {
  const r = evaluateRuleSet(sessionModule, referenceExterns, "registrationFindings", [registration(declared, uris)]);
  if (!r.ok) throw new Error(r.error.message);
  return r.value;
};

const id = (text: string): ConstraintId => {
  const parsed = ConstraintId.parse(text);
  if (!parsed.ok) throw new Error(`識別子が不正です: ${text}`);
  return parsed.value;
};

const reg = (slug: string): ConstraintId => id(`session/registration/${slug}`);

const matches = (type: "Web" | "Native", registered: string, requested: string): boolean => {
  const r = evaluateFn(sessionModule, referenceExterns, "redirectUriMatches", [tag(type), registered, requested]);
  if (!r.ok) throw new Error(r.error.message);
  return r.value === true;
};

describe("登録時の規則: クライアントの種別と URI のスキームとホストの組み合わせ", () => {
  it("web は https だけを許し、違反が無ければ適合とする", () => {
    const f = findingsOf("Web", ["https://client.example/callback"]);
    expect(f).toEqual({ violations: [], warnings: [], unevaluated: [] });
    expect(Findings.conforms(f)).toBe(true);
  });

  it("application_type を省略すると web として扱う", () => {
    expect(findingsOf(undefined, ["https://client.example/callback"]).violations).toEqual([]);
    expect(findingsOf(undefined, ["http://127.0.0.1:8080/callback"]).violations).toEqual([reg("web-no-http")]);
    expect(findingsOf(undefined, ["com.example.app:/callback"]).violations).toEqual([reg("web-no-custom-scheme")]);
  });

  it("web は http を許さない。ループバックのホストでも許さない", () => {
    expect(findingsOf("Web", ["http://client.example/callback"]).violations).toEqual([reg("web-no-http")]);
    expect(findingsOf("Web", ["http://127.0.0.1:8080/callback"]).violations).toEqual([reg("web-no-http")]);
    expect(findingsOf("Web", ["http://localhost:8080/callback"]).violations).toEqual([reg("web-no-http")]);
  });

  it("web は独自スキームを許さない", () => {
    const f = findingsOf("Web", ["com.example.app:/callback"]);
    expect(f.violations).toEqual([reg("web-no-custom-scheme")]);
    expect(findingsOf("Web", ["myapp:/callback"]).violations).toEqual([reg("web-no-custom-scheme")]);
  });

  it("native は https、ピリオドを含む独自スキーム、http のループバックを許す", () => {
    for (const uri of [
      "https://client.example/callback",
      "com.example.app:/callback",
      "http://127.0.0.1:8080/callback",
      "http://[::1]:8080/callback",
    ]) {
      expect(findingsOf("Native", [uri]), uri).toEqual({ violations: [], warnings: [], unevaluated: [] });
    }
  });

  it("native はピリオドを含まない独自スキームを拒否する", () => {
    expect(findingsOf("Native", ["myapp:/callback"]).violations).toEqual([reg("native-scheme-has-period")]);
    expect(findingsOf("Native", ["myapp://callback"]).violations).toEqual([reg("native-scheme-has-period")]);
  });

  it("native はループバック以外の http を拒否する", () => {
    expect(findingsOf("Native", ["http://client.example/callback"]).violations).toEqual([reg("native-http-loopback-only")]);
    expect(findingsOf("Native", ["http://127.0.0.1.attacker.example/callback"]).violations).toEqual([reg("native-http-loopback-only")]);
  });

  it("native の localhost は推奨されないが許し、違反ではなく警告として集める", () => {
    const f = findingsOf("Native", ["http://localhost:8080/callback"]);
    expect(f.violations).toEqual([]);
    expect(f.warnings).toEqual([reg("native-localhost-warned")]);
    expect(Findings.conforms(f)).toBe(true);
    expect(RuleDefinitions.of(sessionModule, reg("native-localhost-warned"))?.rule.severity).toBe("warning");
  });

  it("web の localhost は、警告の対象にしない", () => {
    expect(findingsOf("Web", ["https://localhost/callback"])).toEqual({ violations: [], warnings: [], unevaluated: [] });
  });

  it("どちらの種別も、フラグメントと userinfo を拒否する", () => {
    for (const declared of ["Web", "Native"] as const) {
      expect(findingsOf(declared, ["https://client.example/callback#fragment"]).violations, declared).toEqual([reg("no-fragment")]);
      expect(findingsOf(declared, ["https://user:secret@client.example/callback"]).violations, declared).toEqual([reg("no-userinfo")]);
    }
  });

  it("どちらの種別も、絶対 URI に限る。解釈できない URI は、後続の規則を評価できないものとして集める", () => {
    const f = findingsOf("Web", ["/relative/callback"]);
    expect(f.violations).toEqual([reg("uri-interpretable")]);
    expect(f.unevaluated).toEqual(
      [reg("no-fragment"), reg("no-userinfo"), reg("web-no-custom-scheme"), reg("web-no-http")].sort(),
    );
    expect(f.warnings).toEqual([]);
    const native = findingsOf("Native", ["/relative/callback"]);
    expect(native.violations).toEqual([reg("uri-interpretable")]);
    expect(native.unevaluated).toEqual(
      [reg("native-http-loopback-only"), reg("native-localhost-warned"), reg("native-scheme-has-period"), reg("no-fragment"), reg("no-userinfo")].sort(),
    );
  });

  it("スキームかホストに大文字を含む URI は、登録で拒否する。正規化はしない", () => {
    for (const uri of [
      "HTTPS://client.example/callback",
      "Https://client.example/callback",
      "https://CLIENT.example/callback",
      "https://client.Example/callback",
      "https://client.example.COM:8443/callback",
    ]) {
      const f = findingsOf("Web", [uri]);
      expect(f.violations, uri).toEqual([reg("uri-interpretable")]);
      expect(f.unevaluated.length, uri).toBeGreaterThan(0);
    }
    expect(findingsOf("Native", ["COM.EXAMPLE.APP:/callback"]).violations).toEqual([reg("uri-interpretable")]);
    expect(findingsOf("Native", ["http://LOCALHOST:8080/callback"]).violations).toEqual([reg("uri-interpretable")]);
  });

  it("パス、クエリ、userinfo のパーセントエンコードと大文字は、拒否しない", () => {
    expect(findingsOf("Web", ["https://client.example/Callback?A=1"]).violations).toEqual([]);
    expect(findingsOf("Web", ["https://client.example/a%2Fb?x=%4A#"]).violations).toEqual([reg("no-fragment")]);
    expect(findingsOf("Web", ["https://client.example/a%2Fb?x=%4A"]).violations).toEqual([]);
    expect(findingsOf("Web", ["https://user%40x@client.example/callback"]).violations).toEqual([reg("no-userinfo")]);
  });

  it("ホストにパーセントエンコードを含む URI は、すべてのスキームで拒否する", () => {
    for (const uri of [
      "https://%6Cocalhost:8443/callback",
      "https://%43lient.example/callback",
      "https://%63lient.example/callback",
      "http://%31%32%37.0.0.1:8080/callback",
      "https://client.example%2e/callback",
    ]) {
      for (const declared of ["Web", "Native"] as const) expect(findingsOf(declared, [uri]).violations, `${declared} ${uri}`).toEqual([reg("uri-interpretable")]);
    }
    expect(findingsOf("Native", ["com.example.app://%6cocalhost/callback"]).violations).toEqual([reg("uri-interpretable")]);
  });

  it("ホストが末尾のドットで終わる URI は、すべてのスキームで拒否する", () => {
    for (const uri of ["https://client.example./callback", "https://localhost.:8443/callback", "http://127.0.0.1./callback", "https://./callback"]) {
      for (const declared of ["Web", "Native"] as const) expect(findingsOf(declared, [uri]).violations, `${declared} ${uri}`).toEqual([reg("uri-interpretable")]);
    }
    expect(findingsOf("Native", ["com.example.app://localhost./callback"]).violations).toEqual([reg("uri-interpretable")]);
  });

  it("native は、末尾が localhost の名前も、localhost と同じ警告として集める。web は警告の対象にしない", () => {
    for (const uri of ["https://app.localhost/callback", "https://localhost/callback", "https://.localhost/callback"]) {
      const f = findingsOf("Native", [uri]);
      expect(f.violations, uri).toEqual([]);
      expect(f.warnings, uri).toEqual([reg("native-localhost-warned")]);
    }
    expect(findingsOf("Native", ["https://localhost.evil.example/callback"]).warnings).toEqual([]);
    expect(findingsOf("Native", ["https://notlocalhost/callback"]).warnings).toEqual([]);
    expect(findingsOf("Web", ["https://app.localhost/callback"])).toEqual({ violations: [], warnings: [], unevaluated: [] });
  });

  it("native の http は、localhost の下位の名前を、ループバックとして扱わない", () => {
    const f = findingsOf("Native", ["http://app.localhost:8080/callback"]);
    expect(f.violations).toEqual([reg("native-http-loopback-only")]);
    expect(f.warnings).toEqual([reg("native-localhost-warned")]);
  });

  it("元の文字列のまま解釈できる正しい URI は、拒否しない", () => {
    for (const uri of [
      "https://client.example",
      "https://client.example:443/callback",
      "https://client.example/a/../callback",
      "https://client.example/callback?a='b'",
      "https://client.example//callback",
    ]) {
      expect(findingsOf("Web", [uri]), uri).toEqual({ violations: [], warnings: [], unevaluated: [] });
    }
  });

  it("native は、既定のポートを明示した http のループバックと、任意のポートを登録できる", () => {
    for (const uri of ["http://127.0.0.1:80/callback", "http://127.0.0.1:65535/callback", "http://[::1]:80/callback", "http://127.0.0.1/callback"]) {
      expect(findingsOf("Native", [uri]), uri).toEqual({ violations: [], warnings: [], unevaluated: [] });
    }
  });

  it("構文に合わない文字列は、解釈できない URI として拒否する", () => {
    for (const uri of [
      "https://client.example/call back",
      "https://client.example\\callback",
      "https://client.example/%zz",
      "https://client.example:/callback",
      "https://client.example:65536/callback",
      "https://client.example/call\tback",
      "https://client.example/\u0000",
      "https://cli\u00ebnt.example/callback",
    ]) {
      expect(findingsOf("Web", [uri]).violations, uri).toEqual([reg("uri-interpretable")]);
    }
  });

  it("http と https は、権限部かホストが無い URI を拒否する", () => {
    for (const uri of ["https:/callback", "https:callback", "https:///callback", "https://:8443/callback", "http://"]) {
      expect(findingsOf("Web", [uri]).violations, uri).toEqual([reg("uri-interpretable")]);
    }
    expect(findingsOf("Native", ["http:///callback"]).violations).toEqual([reg("uri-interpretable")]);
  });

  it("native の http は、ループバックの別表記を拒否する", () => {
    for (const uri of [
      "http://127.1:8080/callback",
      "http://2130706433:8080/callback",
      "http://0x7f.0.0.1:8080/callback",
      "http://0177.0.0.1:8080/callback",
      "http://127.000.000.001:8080/callback",
      "http://[0:0:0:0:0:0:0:1]:8080/callback",
      "http://[::0001]:8080/callback",
      "http://[::ffff:127.0.0.1]:8080/callback",
      "http://127.0.0.1.attacker.example:8080/callback",
    ]) {
      expect(findingsOf("Native", [uri]).violations, uri).toEqual([reg("native-http-loopback-only")]);
    }
  });

  it("https と独自スキームは、ホストがループバックでも登録できる。ポートの例外の対象にはならない", () => {
    for (const declared of ["Web", "Native"] as const) {
      expect(findingsOf(declared, ["https://127.0.0.1:8443/callback"]).violations, declared).toEqual([]);
    }
    expect(findingsOf("Native", ["com.example.app://127.0.0.1:8080/callback"])).toEqual({ violations: [], warnings: [], unevaluated: [] });
    expect(findingsOf("Native", ["https://localhost:8443/callback"]).violations).toEqual([]);
  });

  it("redirect_uri を1つも登録しない登録は、違反とする", () => {
    for (const declared of ["Web", "Native", undefined] as const) {
      expect(findingsOf(declared, []), String(declared)).toEqual({ violations: [reg("redirect-uris-present")], warnings: [], unevaluated: [] });
    }
  });
});

describe("登録時の規則: 複数の違反と警告が同時に集まる", () => {
  it("native の複数の URI の違反を、すべて集める", () => {
    const f = findingsOf("Native", ["http://client.example/callback", "myapp:/callback", "https://client.example/callback#x"]);
    expect(f.violations).toEqual([reg("native-http-loopback-only"), reg("native-scheme-has-period"), reg("no-fragment")].sort());
    expect(f.unevaluated).toEqual([]);
  });

  it("web の複数の URI の違反を、すべて集める", () => {
    const f = findingsOf("Web", ["http://client.example/callback#x", "com.example.app:/callback", "https://u@client.example/callback"]);
    expect(f.violations).toEqual([reg("no-fragment"), reg("no-userinfo"), reg("web-no-custom-scheme"), reg("web-no-http")].sort());
  });

  it("違反と警告が同時にあるときは、別々の集合に分ける", () => {
    const f = findingsOf("Native", ["http://localhost:8080/callback", "myapp:/callback"]);
    expect(f.violations).toEqual([reg("native-scheme-has-period")]);
    expect(f.warnings).toEqual([reg("native-localhost-warned")]);
    expect(Findings.conforms(f)).toBe(false);
  });

  it("警告だけのときは、適合する", () => {
    const f = findingsOf("Native", ["http://localhost:8080/callback", "http://127.0.0.1:8080/callback"]);
    expect(f.violations).toEqual([]);
    expect(f.warnings).toEqual([reg("native-localhost-warned")]);
    expect(Findings.conforms(f)).toBe(true);
  });

  it("解釈できない URI が混じっても、解釈できた URI の違反は集め、評価できなかった規則も別に示す", () => {
    const f = findingsOf("Native", ["/relative", "myapp:/callback"]);
    expect(f.violations).toEqual([reg("native-scheme-has-period"), reg("uri-interpretable")].sort());
    expect(f.unevaluated).toContain(reg("native-scheme-has-period"));
    expect(f.warnings).toEqual([]);
  });

  it("URI を持たない登録と、解釈できない URI が同時にあれば、違反の数は URI の数に依らない", () => {
    const one = findingsOf("Web", ["/a"]);
    const many = findingsOf("Web", ["/a", "/b", "/c"]);
    expect(many.violations).toEqual(one.violations);
    expect(many.unevaluated).toEqual(one.unevaluated);
  });

  it("違反の値は制約の識別子で、名称と対象の項目と根拠は、制約の定義から引く", () => {
    const f = findingsOf("Native", ["myapp:/callback"]);
    const [first] = f.violations;
    expect(first).toBe(reg("native-scheme-has-period"));
    const definition = first === undefined ? undefined : RuleDefinitions.of(sessionModule, first);
    expect(definition?.fn).toBe("redirectUriFindings");
    expect(definition?.rule.constraint.title).toContain("ピリオド");
    expect(definition?.rule.field).toBe("redirectUris");
    expect(definition?.rule.constraint.basis.some((b) => b.kind === "requirement" && b.id === "rfc8252/registration/reject-scheme-without-period")).toBe(true);
    expect(Object.keys(f)).toEqual(["violations", "warnings", "unevaluated"]);
    expect(f.violations.every((v) => typeof v === "string")).toBe(true);
  });
});

describe("モデルの登録内容は、登録時の規則に適合する", () => {
  const registered = sessionModule.consts.find((c) => c.name === "registeredClients");

  it("すべてのクライアントが、違反も評価できない規則も持たず、警告は共有の秘密を使う c1 の1件だけである", () => {
    if (registered === undefined) throw new Error("registeredClients がありません");
    const value = evaluateExpr(sessionModule, referenceExterns, registered.value, new Map());
    if (!value.ok || typeof value.value !== "object" || !("kind" in value.value) || value.value.kind !== "map") throw new Error("Map ではありません");
    expect(value.value.entries.length).toBe(4);
    for (const [client, entry] of value.value.entries) {
      const r = evaluateRuleSet(sessionModule, referenceExterns, "registrationFindings", [entry]);
      const warnings = client === "c1" ? [reg("symmetric-secret-warned")] : [];
      expect(r.ok && r.value, String(client)).toEqual({ violations: [], warnings, unevaluated: [] });
    }
  });
});

describe("照合の規則: 具体的な文字列", () => {
  const loopback = "http://127.0.0.1:8080/callback";

  it("web は、ポートも含めて完全一致とする", () => {
    expect(matches("Web", "https://client.example/callback", "https://client.example/callback")).toBe(true);
    expect(matches("Web", "https://client.example:8443/callback", "https://client.example:9443/callback")).toBe(false);
    expect(matches("Web", "https://client.example/callback", "https://client.example:8443/callback")).toBe(false);
    expect(matches("Web", "https://127.0.0.1:8443/callback", "https://127.0.0.1:9443/callback")).toBe(false);
    expect(matches("Web", loopback, "http://127.0.0.1:9090/callback")).toBe(false);
  });

  it("native のループバックは、ポート番号だけを無視する", () => {
    expect(matches("Native", loopback, "http://127.0.0.1:9090/callback")).toBe(true);
    expect(matches("Native", loopback, loopback)).toBe(true);
    expect(matches("Native", "http://[::1]:8080/callback", "http://[::1]:9090/callback")).toBe(true);
    expect(matches("Native", "http://localhost:8080/callback", "http://localhost:9090/callback")).toBe(true);
  });

  it("native のループバックは、既定のポートを明示した URI も、任意のポートの URI と一致とする", () => {
    expect(matches("Native", "http://127.0.0.1:80/callback", "http://127.0.0.1:9090/callback")).toBe(true);
    expect(matches("Native", loopback, "http://127.0.0.1:80/callback")).toBe(true);
    expect(matches("Native", "http://127.0.0.1:80/callback", "http://127.0.0.1:80/callback")).toBe(true);
  });

  it("ポートの例外は、登録側と要求側の両方が http のループバックのときだけ適用する", () => {
    expect(matches("Native", "https://127.0.0.1:8443/callback", "https://127.0.0.1:9443/callback")).toBe(false);
    expect(matches("Native", "https://localhost:8443/callback", "https://localhost:9443/callback")).toBe(false);
    expect(matches("Native", "https://[::1]:8443/callback", "https://[::1]:9443/callback")).toBe(false);
    expect(matches("Native", "https://127.0.0.1:8443/callback", "https://127.0.0.1/callback")).toBe(false);
    expect(matches("Native", "com.example.app://127.0.0.1:8080/callback", "com.example.app://127.0.0.1:9090/callback")).toBe(false);
    expect(matches("Native", "com.example.app://localhost:8080/callback", "com.example.app://localhost:9090/callback")).toBe(false);
    expect(matches("Native", "https://127.0.0.1:8443/callback", "https://127.0.0.1:8443/callback")).toBe(true);
    expect(matches("Native", loopback, "https://127.0.0.1:9090/callback")).toBe(false);
    expect(matches("Native", "https://127.0.0.1:8080/callback", "http://127.0.0.1:9090/callback")).toBe(false);
  });

  it("ループバックの別表記は、ブラウザが 127.0.0.1 と解釈しても、ポートの例外の対象にしない", () => {
    expect(matches("Native", "http://127.1:8080/callback", "http://127.1:9090/callback")).toBe(false);
    expect(matches("Native", "http://2130706433:8080/callback", "http://2130706433:9090/callback")).toBe(false);
    expect(matches("Native", "http://0x7f.0.0.1:8080/callback", "http://0x7f.0.0.1:9090/callback")).toBe(false);
    expect(matches("Native", "http://[0:0:0:0:0:0:0:1]:8080/callback", "http://[0:0:0:0:0:0:0:1]:9090/callback")).toBe(false);
    expect(matches("Native", "http://[::ffff:127.0.0.1]:8080/callback", "http://[::ffff:127.0.0.1]:9090/callback")).toBe(false);
    expect(matches("Native", "http://127.1:8080/callback", "http://127.1:8080/callback")).toBe(true);
  });

  it("native のループバックは、ポートの有無の違いもポートの違いとして許す", () => {
    expect(matches("Native", "http://127.0.0.1/callback", loopback)).toBe(true);
    expect(matches("Native", loopback, "http://127.0.0.1/callback")).toBe(true);
  });

  it("native でも、ループバック以外はポートまで完全一致とする", () => {
    expect(matches("Native", "https://client.example:8443/callback", "https://client.example:9443/callback")).toBe(false);
    expect(matches("Native", "http://client.example:8080/callback", "http://client.example:9090/callback")).toBe(false);
    expect(matches("Native", "https://127.0.0.1.attacker.example:8080/callback", "https://127.0.0.1.attacker.example:9090/callback")).toBe(false);
  });

  it("スキーム、ホスト、パス、クエリの違いは区別する", () => {
    expect(matches("Native", loopback, "https://127.0.0.1:8080/callback")).toBe(false);
    expect(matches("Native", loopback, "http://127.0.0.1:9090/other")).toBe(false);
    expect(matches("Native", loopback, "http://127.0.0.1:9090/callback/")).toBe(false);
    expect(matches("Native", "http://127.0.0.1:8080/callback?a=1", "http://127.0.0.1:9090/callback?a=1")).toBe(true);
    expect(matches("Native", "http://127.0.0.1:8080/callback?a=1", "http://127.0.0.1:9090/callback?a=2")).toBe(false);
    expect(matches("Native", "http://127.0.0.1:8080/callback?a=1", "http://127.0.0.1:9090/callback")).toBe(false);
    expect(matches("Native", "http://127.0.0.1:8080/callback", "http://127.0.0.1:9090/callback?")).toBe(false);
  });

  it("127.0.0.1、[::1]、localhost は、互いに別のホストとして扱う", () => {
    const hosts = ["127.0.0.1", "[::1]", "localhost"];
    for (const a of hosts) {
      for (const b of hosts) {
        expect(matches("Native", `http://${a}:8080/callback`, `http://${b}:9090/callback`), `${a} と ${b}`).toBe(a === b);
      }
    }
  });

  it("http を https に読み替えない", () => {
    for (const type of ["Web", "Native"] as const) {
      expect(matches(type, "https://client.example/callback", "http://client.example/callback"), type).toBe(false);
      expect(matches(type, "http://client.example/callback", "https://client.example/callback"), type).toBe(false);
    }
  });

  it("独自スキームは、完全一致だけを一致とする", () => {
    expect(matches("Native", "com.example.app:/callback", "com.example.app:/callback")).toBe(true);
    expect(matches("Native", "com.example.app:/callback", "com.example.app:/other")).toBe(false);
    expect(matches("Native", "com.example.app:/callback", "com.example.other:/callback")).toBe(false);
    expect(matches("Web", "com.example.app:/callback", "com.example.app:/callback")).toBe(true);
  });

  it("末尾のスラッシュの違いは区別する", () => {
    for (const type of ["Web", "Native"] as const) {
      expect(matches(type, "https://client.example/callback", "https://client.example/callback/"), type).toBe(false);
    }
  });

  it("紛らわしい URI は、一致としない: userinfo", () => {
    expect(matches("Native", loopback, "http://127.0.0.1:8080@attacker.example/callback")).toBe(false);
    expect(matches("Native", loopback, "http://user@127.0.0.1:9090/callback")).toBe(false);
    expect(matches("Native", loopback, "http://127.0.0.1@attacker.example:9090/callback")).toBe(false);
    expect(matches("Native", "http://user@127.0.0.1:8080/callback", "http://user@127.0.0.1:9090/callback")).toBe(false);
    expect(matches("Web", "https://client.example/callback", "https://client.example@attacker.example/callback")).toBe(false);
  });

  it("紛らわしい URI は、一致としない: ホストの接尾辞の違い", () => {
    expect(matches("Native", loopback, "http://127.0.0.1.attacker.example:9090/callback")).toBe(false);
    expect(matches("Native", "http://localhost:8080/callback", "http://localhost.attacker.example:9090/callback")).toBe(false);
    expect(matches("Native", "http://localhost:8080/callback", "http://notlocalhost:9090/callback")).toBe(false);
    expect(matches("Web", "https://client.example/callback", "https://attacker.client.example/callback")).toBe(false);
  });

  it("紛らわしい URI は、一致としない: 大文字小文字", () => {
    expect(matches("Native", "http://localhost:8080/callback", "http://LOCALHOST:9090/callback")).toBe(false);
    expect(matches("Native", "http://localhost:8080/callback", "HTTP://localhost:9090/callback")).toBe(false);
    expect(matches("Native", "http://localhost:8080/callback", "http://localhost:9090/CALLBACK")).toBe(false);
    expect(matches("Web", "https://client.example/callback", "https://CLIENT.example/callback")).toBe(false);
  });

  it("紛らわしい URI は、一致としない: ホストのパーセントエンコードと末尾のドット", () => {
    expect(matches("Native", "http://localhost:8080/callback", "http://%6Cocalhost:9090/callback")).toBe(false);
    expect(matches("Native", "http://localhost:8080/callback", "http://localhost.:9090/callback")).toBe(false);
    expect(matches("Native", loopback, "http://127.0.0.1.:9090/callback")).toBe(false);
    expect(matches("Native", "http://localhost:8080/callback", "http://app.localhost:9090/callback")).toBe(false);
    expect(matches("Web", "https://client.example/callback", "https://client.example./callback")).toBe(false);
    expect(matches("Web", "https://client.example/callback", "https://%63lient.example/callback")).toBe(false);
  });

  it("紛らわしい URI は、一致としない: パーセントエンコード", () => {
    expect(matches("Native", loopback, "http://127.0.0.1:9090/%63allback")).toBe(false);
    expect(matches("Native", loopback, "http://127.0.0.1:9090/callbac%6B")).toBe(false);
    expect(matches("Native", loopback, "http://%31%32%37.0.0.1:9090/callback")).toBe(false);
    expect(matches("Web", "https://client.example/callback", "https://client.example/%63allback")).toBe(false);
  });

  it("紛らわしい URI は、一致としない: 範囲外のポート", () => {
    expect(matches("Native", loopback, "http://127.0.0.1:65536/callback")).toBe(false);
    expect(matches("Native", loopback, "http://127.0.0.1:99999/callback")).toBe(false);
    expect(matches("Native", loopback, "http://127.0.0.1:65535/callback")).toBe(true);
  });

  it("紛らわしい URI は、一致としない: IPv6 の別表記", () => {
    expect(matches("Native", "http://[::1]:8080/callback", "http://[0:0:0:0:0:0:0:1]:9090/callback")).toBe(false);
    expect(matches("Native", "http://[::1]:8080/callback", "http://[0000:0000:0000:0000:0000:0000:0000:0001]:9090/callback")).toBe(false);
    expect(matches("Native", "http://[::1]:8080/callback", "http://[::0001]:9090/callback")).toBe(false);
    expect(matches("Native", "http://127.0.0.1:8080/callback", "http://[::ffff:127.0.0.1]:9090/callback")).toBe(false);
    expect(matches("Native", "http://[::1]:8080/callback", "http://[::1]:9090/callback")).toBe(true);
  });

  it("紛らわしい URI は、一致としない: 既定のポートの明示と、IPv4 の別表記", () => {
    expect(matches("Web", "https://client.example/callback", "https://client.example:443/callback")).toBe(false);
    expect(matches("Native", loopback, "http://127.1:9090/callback")).toBe(false);
    expect(matches("Native", loopback, "http://0x7f.0.0.1:9090/callback")).toBe(false);
    expect(matches("Native", loopback, "http://2130706433:9090/callback")).toBe(false);
  });

  it("要求の URI がフラグメントを含めば、ポートの例外では一致としない", () => {
    expect(matches("Native", loopback, "http://127.0.0.1:9090/callback#fragment")).toBe(false);
  });

  it("解釈できない URI は、ポートの例外では一致としない。完全一致の経路は、解釈を要しない", () => {
    expect(matches("Native", loopback, "not a uri")).toBe(false);
    expect(matches("Native", "not a uri", "http://127.0.0.1:9090/callback")).toBe(false);
    expect(matches("Native", "not a uri", "not a uri")).toBe(true);
  });
});

describe("照合の規則: 代表の URI の全組み合わせで、部品から求めた判定と一致する", () => {
  const partsOf = (value: string) => {
    const m = /^([a-z.]+):(?:\/\/([^/:]*)(?::([0-9]+))?)?(\/[^?#]*)(\?[^#]*)?$/u.exec(value);
    if (m === null) throw new Error(`代表の URI の形式ではありません: ${value}`);
    return { scheme: m[1] ?? "", host: m[2] ?? "", port: m[3] ?? "", path: m[4] ?? "", search: m[5] ?? "" };
  };
  const loopbackHosts = ["127.0.0.1", "[::1]", "localhost"];
  const oracle = (type: "Web" | "Native", registered: string, requested: string): boolean => {
    const r = partsOf(registered);
    const u = partsOf(requested);
    const same = r.scheme === u.scheme && r.host === u.host && r.path === u.path && r.search === u.search;
    const httpLoopback = (p: { scheme: string; host: string }) => p.scheme === "http" && loopbackHosts.includes(p.host);
    return same && (r.port === u.port || (type === "Native" && httpLoopback(r) && httpLoopback(u)));
  };

  it("web と native のどちらでも、判定が一致する", () => {
    const values = redirectRepresentatives.map(([, value]) => value);
    for (const type of ["Web", "Native"] as const) {
      for (const registered of values) {
        for (const requested of values) {
          expect(matches(type, registered, requested), `${type} ${registered} ${requested}`).toBe(oracle(type, registered, requested));
        }
      }
    }
  });
});

const fieldsOfOk = (parts: Value): Readonly<Record<string, Value>> => {
  if (typeof parts !== "object" || !("tag" in parts) || parts.tag !== "Ok" || parts.payload === undefined || typeof parts.payload !== "object" || !("fields" in parts.payload)) {
    throw new Error("解釈に失敗しました");
  }
  return parts.payload.fields;
};

const textOf = (option: Value | undefined): string | undefined =>
  typeof option === "object" && "payload" in option && typeof option.payload === "string" ? option.payload : undefined;

const rebuild = (f: Readonly<Record<string, Value>>): string => {
  const userinfo = textOf(f.userinfo);
  const port = textOf(f.port);
  const query = textOf(f.query);
  const fragment = textOf(f.fragment);
  const authority = f.hasAuthority === true ? `//${userinfo === undefined ? "" : `${userinfo}@`}${String(f.host)}${port === undefined ? "" : `:${port}`}` : "";
  return `${String(f.scheme)}:${authority}${String(f.path)}${query === undefined ? "" : `?${query}`}${fragment === undefined ? "" : `#${fragment}`}`;
};

describe("URI の解釈", () => {
  const parse = (uri: string): Value => {
    const r = evaluateFn(sessionModule, referenceExterns, "parseRedirectUri", [uri]);
    if (!r.ok) throw new Error(r.error.message);
    return r.value;
  };
  const parts = (over: Readonly<Record<string, Value>>): Value =>
    tag(
      "Ok",
      record({
        scheme: "https",
        hasAuthority: true,
        userinfo: tag("None"),
        host: "client.example",
        port: tag("None"),
        path: "/cb",
        query: tag("None"),
        fragment: tag("None"),
        ...over,
      }),
    );

  it("スキーム、権限部の有無、userinfo、ホスト、ポート、パス、クエリ、フラグメントに分ける", () => {
    expect(parse("http://127.0.0.1:8080/callback?a=1")).toEqual(
      parts({ scheme: "http", host: "127.0.0.1", port: tag("Some", "8080"), path: "/callback", query: tag("Some", "a=1") }),
    );
    expect(parse("com.example.app:/callback")).toEqual(
      parts({ scheme: "com.example.app", hasAuthority: false, host: "", path: "/callback" }),
    );
    expect(parse("http://[::1]/cb")).toEqual(parts({ scheme: "http", host: "[::1]" }));
    expect(parse("https://u:p@client.example/cb#f")).toEqual(
      parts({ userinfo: tag("Some", "u:p"), fragment: tag("Some", "f") }),
    );
  });

  it("構文に合わない文字列と、小文字でないスキームとホストと、ホストの無い http を、失敗の種類を分けて返す", () => {
    expect(parse("/relative")).toEqual(tag("Err", tag("Unparseable")));
    expect(parse("http://127.0.0.1:99999/cb")).toEqual(tag("Err", tag("Unparseable")));
    expect(parse("HTTP://127.0.0.1/cb")).toEqual(tag("Err", tag("NotLowercase")));
    expect(parse("http://[::FFFF]/cb")).toEqual(tag("Err", tag("NotLowercase")));
    expect(parse("https:/cb")).toEqual(tag("Err", tag("MissingHost")));
    expect(parse("https://%6Cocalhost/cb")).toEqual(tag("Err", tag("PercentEncodedHost")));
    expect(parse("https://localhost./cb")).toEqual(tag("Err", tag("TrailingDotHost")));
  });

  it("正規化しない。パスの無い URI、既定のポートの明示、別表記の IPv6 は、そのまま部品に残る", () => {
    expect(parse("https://client.example")).toEqual(parts({ path: "" }));
    expect(parse("https://client.example:443/cb")).toEqual(parts({ port: tag("Some", "443") }));
    expect(parse("http://[0:0:0:0:0:0:0:1]/cb")).toEqual(parts({ scheme: "http", host: "[0:0:0:0:0:0:0:1]" }));
  });

  it("空のクエリと空のフラグメントを、無いものと区別して部品に残す", () => {
    expect(parse("https://client.example/cb?")).toEqual(parts({ query: tag("Some", "") }));
    expect(parse("https://client.example/cb#")).toEqual(parts({ fragment: tag("Some", "") }));
    expect(parse("https://client.example/cb")).toEqual(parts({}));
  });

  it("権限部の無い URI と、ホストが空の権限部を持つ URI を区別する", () => {
    expect(parse("com.example.app:/cb")).toEqual(parts({ scheme: "com.example.app", hasAuthority: false, host: "" }));
    expect(parse("com.example.app:///cb")).toEqual(parts({ scheme: "com.example.app", hasAuthority: true, host: "" }));
  });

  it("部品を元の形に組み立て直すと、元の文字列に一致する", () => {
    for (const [, value] of redirectRepresentatives) expect(rebuild(fieldsOfOk(parse(value))), value).toBe(value);
  });
});

describe("Quint の抽象が、参照実装の解釈と一致する", () => {
  const abstraction = (name: string) => {
    const a = sessionModule.fnAbstractions.find((x) => x.fn === name);
    if (a === undefined) throw new Error(`抽象 ${name} がありません`);
    return a.body;
  };

  it("代表の URI の部品の対応表が、参照実装の解釈と一致する", () => {
    expect(uriPartsTable.map(([label]) => label)).toEqual(redirectRepresentatives.map(([label]) => label));
    for (const [, value] of redirectRepresentatives) {
      const concrete = evaluateFn(sessionModule, referenceExterns, "parseRedirectUri", [value]);
      const abstract = evaluateFn(sessionModule, referenceExterns, "parseRedirectUri", [value], abstraction("parseRedirectUri"));
      expect(concrete.ok && abstract.ok, value).toBe(true);
      if (concrete.ok && abstract.ok) expect(key(abstract.value), value).toBe(key(concrete.value));
    }
  });

  it("スキームの要素の数の対応表が、具体定義と一致する", () => {
    for (const [, value] of schemeRepresentatives) {
      const concrete = evaluateFn(sessionModule, referenceExterns, "schemeLabelCount", [value]);
      const abstract = evaluateFn(sessionModule, referenceExterns, "schemeLabelCount", [value], abstraction("schemeLabelCount"));
      expect(concrete.ok && abstract.ok, value).toBe(true);
      if (concrete.ok && abstract.ok) expect(key(abstract.value), value).toBe(key(concrete.value));
    }
    const dotted = evaluateFn(sessionModule, referenceExterns, "schemeLabelCount", ["com.example.app"]);
    expect(dotted.ok && dotted.value).toBe(3);
    const plain = evaluateFn(sessionModule, referenceExterns, "schemeLabelCount", ["myapp"]);
    expect(plain.ok && plain.value).toBe(1);
  });

  it("代表値の部品が、型の抽象の代表値に含まれる", () => {
    const repsOf = (type: string) => {
      const a = sessionModule.typeAbstractions.find((x) => x.concrete === type);
      return a?.kind === "representatives" ? a.representatives.map((r) => r.value) : [];
    };
    for (const [, parts] of uriPartsTable) {
      expect(repsOf("UriScheme")).toContain(parts.scheme);
      expect(repsOf("UriHost")).toContain(parts.host);
      expect(repsOf("UriPath")).toContain(parts.path);
    }
  });
});

describe("ポート以外が元の文字列として一致することの保証", () => {
  const schemes = ["http", "https", "myapp"];
  const hosts = ["127.0.0.1", "[::1]", "localhost", "LOCALHOST", "127.0.0.1.evil.example", "[0:0:0:0:0:0:0:1]", "0x7f.1", "user@127.0.0.1", "client.example"];
  const ports = ["", ":80", ":443", ":8080", ":9090", ":99999"];
  const paths = ["", "/", "/cb", "/CB", "/%63b", "/a/../cb", "/cb/"];
  const queries = ["", "?", "?a=1"];
  const fragments = ["", "#f"];
  const corpus = schemes.flatMap((scheme) =>
    hosts.flatMap((host) =>
      ports.flatMap((port) =>
        paths.flatMap((path) =>
          queries.flatMap((query) => fragments.map((fragment) => `${scheme}://${host}${port}${path}${query}${fragment}`))))));

  const parsed = (uri: string): Value | undefined => {
    const r = evaluateFn(sessionModule, referenceExterns, "parseRedirectUri", [uri]);
    if (!r.ok) throw new Error(r.error.message);
    return typeof r.value === "object" && "tag" in r.value && r.value.tag === "Ok" ? r.value.payload : undefined;
  };

  it("解釈できた URI は、部品を元の形に組み立て直すと、元の文字列に一致する", () => {
    let interpreted = 0;
    for (const uri of corpus) {
      const p = parsed(uri);
      if (p === undefined) continue;
      interpreted += 1;
      if (typeof p !== "object" || !("fields" in p)) throw new Error("レコードではありません");
      expect(rebuild(p.fields), uri).toBe(uri);
    }
    expect(interpreted).toBeGreaterThan(300);
    expect(interpreted).toBeLessThan(corpus.length);
  });

  it("ポート以外の部品が一致すると判定した URI の組は、ポートの部分を除くと元の文字列が一致する", () => {
    const stripPort = (uri: string): string => uri.replace(/^([a-z]+:\/\/(?:\[[^\]]*\]|[^/?#:]*))(?::[0-9]*)?/u, "$1");
    const sample = corpus.filter((uri) => !uri.includes("#") && !uri.includes("user@") && !uri.includes("0x7f") && !uri.includes("..") && uri.startsWith("http://"));
    let equal = 0;
    for (const a of sample) {
      for (const b of sample) {
        const r = evaluateFn(sessionModule, referenceExterns, "redirectUriEqualExceptPort", [a, b]);
        if (!r.ok) throw new Error(r.error.message);
        if (r.value !== true) continue;
        equal += 1;
        expect(stripPort(a), `${a} と ${b}`).toBe(stripPort(b));
      }
    }
    expect(equal).toBeGreaterThan(100);
  });

  it("元の文字列が異なる URI の組は、ポート以外の部品が一致すると判定しない", () => {
    const sample = corpus.filter((uri) => uri.startsWith("http://localhost") || uri.startsWith("http://LOCALHOST") || uri.startsWith("http://127.0.0.1"));
    const stripPort = (uri: string): string => uri.replace(/^([a-z]+:\/\/(?:\[[^\]]*\]|[^/?#:]*))(?::[0-9]*)?/u, "$1");
    for (const a of sample.slice(0, 120)) {
      for (const b of sample.slice(0, 120)) {
        if (stripPort(a) === stripPort(b)) continue;
        const r = evaluateFn(sessionModule, referenceExterns, "redirectUriEqualExceptPort", [a, b]);
        expect(r.ok && r.value, `${a} と ${b}`).toBe(false);
      }
    }
  });
});

describe("ポートの例外をスキームに関係なく適用する変異", () => {
  const mutant = mutants.find((m) => m.name === "loopbackAnyScheme");
  const mutatedMatches = (registered: string, requested: string): boolean => {
    if (mutant === undefined) throw new Error("変異 loopbackAnyScheme がありません");
    const r = evaluateFn(mutant.apply(sessionModule), referenceExterns, "redirectUriMatches", [tag("Native"), registered, requested]);
    if (!r.ok) throw new Error(r.error.message);
    return r.value === true;
  };

  it("検出する不変条件と、検査範囲を持つ", () => {
    expect(mutant?.target).toBe("portVariesOnlyForNativeLoopback");
    expect(sessionModule.scopes.some((s) => s.mutants.some((m) => m === "loopbackAnyScheme"))).toBe(true);
  });

  it("変異すると、https と独自スキームのループバックでも、ポートの違いを一致とする", () => {
    expect(mutatedMatches("https://127.0.0.1:8443/callback", "https://127.0.0.1:9443/callback")).toBe(true);
    expect(mutatedMatches("com.example.app://127.0.0.1:8080/callback", "com.example.app://127.0.0.1:9090/callback")).toBe(true);
    expect(matches("Native", "https://127.0.0.1:8443/callback", "https://127.0.0.1:9443/callback")).toBe(false);
  });

  it("変異しても、ループバック以外のホストは、ポートの違いを一致としない", () => {
    expect(mutatedMatches("https://client.example:8443/callback", "https://client.example:9443/callback")).toBe(false);
  });

  it("モデルの native のクライアントは、https のループバックの redirect_uri を登録し、変異を検出できる", () => {
    const registered = sessionModule.consts.find((c) => c.name === "registeredClients");
    if (registered === undefined) throw new Error("registeredClients がありません");
    expect(JSON.stringify(registered.value)).toContain("https://127.0.0.1:8443/callback");
    const scope = sessionModule.scopes.find((s) => s.name === "redirectUriMatch");
    expect(JSON.stringify(scope?.values)).toContain("https://127.0.0.1:9443/callback");
  });
});

describe("ポートの例外を web にも適用する変異", () => {
  const mutant = mutants.find((m) => m.name === "webPortException");
  const mutatedMatches = (type: "Web" | "Native", registered: string, requested: string): boolean => {
    if (mutant === undefined) throw new Error("変異 webPortException がありません");
    const r = evaluateFn(mutant.apply(sessionModule), referenceExterns, "redirectUriMatches", [tag(type), registered, requested]);
    if (!r.ok) throw new Error(r.error.message);
    return r.value === true;
  };

  it("変異すると、web のクライアントでも、http のループバックはポートの違いを一致とする", () => {
    expect(mutatedMatches("Web", "http://127.0.0.1:8080/callback", "http://127.0.0.1:9090/callback")).toBe(true);
    expect(matches("Web", "http://127.0.0.1:8080/callback", "http://127.0.0.1:9090/callback")).toBe(false);
  });

  it("変異しても、https のループバックは、ポートの違いを一致としない。変異が検出されるには、web のクライアントの http のループバックの登録が要る", () => {
    expect(mutatedMatches("Web", "https://127.0.0.1:8443/callback", "https://127.0.0.1:9443/callback")).toBe(false);
    const registered = mutant?.apply(sessionModule).consts.find((c) => c.name === "registeredClients");
    expect(JSON.stringify(registered?.value)).toContain("http://127.0.0.1:8080/callback");
    expect(JSON.stringify(sessionModule.consts.find((c) => c.name === "registeredClients")?.value).split("http://127.0.0.1:8080/callback").length).toBe(2);
  });
});
