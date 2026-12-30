import { describe, expect, it } from "vitest";
import { redirectRepresentatives, schemeRepresentatives, uriPartsTable } from "../models/session/abstractions.ts";
import { sessionModule } from "../models/session/index.ts";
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

  it("解釈後の表記が元の文字列と一致しない URI は、解釈できない URI として扱う", () => {
    for (const uri of [
      "HTTPS://client.example/callback",
      "https://CLIENT.example/callback",
      "https://client.example:443/callback",
      "https://client.example",
      "http://[0:0:0:0:0:0:0:1]:8080/callback",
      "https://client.example/a/../callback",
    ]) {
      const f = findingsOf("Web", [uri]);
      expect(f.violations, uri).toEqual([reg("uri-interpretable")]);
      expect(f.unevaluated.length, uri).toBeGreaterThan(0);
    }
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

  it("すべてのクライアントが、違反も警告も評価できない規則も持たない", () => {
    if (registered === undefined) throw new Error("registeredClients がありません");
    const value = evaluateExpr(sessionModule, referenceExterns, registered.value, new Map());
    if (!value.ok || typeof value.value !== "object" || !("kind" in value.value) || value.value.kind !== "map") throw new Error("Map ではありません");
    expect(value.value.entries.length).toBe(4);
    for (const [client, entry] of value.value.entries) {
      const r = evaluateRuleSet(sessionModule, referenceExterns, "registrationFindings", [entry]);
      expect(r.ok && r.value, String(client)).toEqual({ violations: [], warnings: [], unevaluated: [] });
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
    const u = URL.parse(value);
    if (u === null) throw new Error(`解釈できません: ${value}`);
    return { scheme: u.protocol, host: u.hostname, port: u.port, path: u.pathname, search: u.search };
  };
  const loopbackHosts = ["127.0.0.1", "[::1]", "localhost"];
  const oracle = (type: "Web" | "Native", registered: string, requested: string): boolean => {
    const r = partsOf(registered);
    const u = partsOf(requested);
    const same = r.scheme === u.scheme && r.host === u.host && r.path === u.path && r.search === u.search;
    return same && (r.port === u.port || (type === "Native" && loopbackHosts.includes(r.host)));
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

describe("URI の解釈", () => {
  const parse = (uri: string): Value => {
    const r = evaluateFn(sessionModule, referenceExterns, "parseRedirectUri", [uri]);
    if (!r.ok) throw new Error(r.error.message);
    return r.value;
  };

  it("スキーム、ホスト、ポート、パス、クエリに分ける", () => {
    expect(parse("http://127.0.0.1:8080/callback?a=1")).toEqual(
      tag(
        "Ok",
        record({
          scheme: "http",
          host: "127.0.0.1",
          port: tag("Some", 8080),
          path: "/callback",
          query: tag("Some", "a=1"),
          userinfo: false,
          fragment: false,
        }),
      ),
    );
    expect(parse("com.example.app:/callback")).toEqual(
      tag(
        "Ok",
        record({ scheme: "com.example.app", host: "", port: tag("None"), path: "/callback", query: tag("None"), userinfo: false, fragment: false }),
      ),
    );
    expect(parse("http://[::1]/cb")).toEqual(
      tag("Ok", record({ scheme: "http", host: "[::1]", port: tag("None"), path: "/cb", query: tag("None"), userinfo: false, fragment: false })),
    );
  });

  it("解釈できない文字列と、元の文字列と一致しない解釈を、失敗の種類を分けて返す", () => {
    expect(parse("/relative")).toEqual(tag("Err", tag("Unparseable")));
    expect(parse("http://127.0.0.1:99999/cb")).toEqual(tag("Err", tag("Unparseable")));
    expect(parse("HTTP://127.0.0.1/cb")).toEqual(tag("Err", tag("NotCanonical")));
    expect(parse("http://[0:0:0:0:0:0:0:1]/cb")).toEqual(tag("Err", tag("NotCanonical")));
    expect(parse("https://client.example")).toEqual(tag("Err", tag("NotCanonical")));
  });

  it("空のクエリと空のフラグメントも、部品に残る", () => {
    const withEmptyQuery = parse("https://client.example/cb?");
    expect(withEmptyQuery).toEqual(
      tag("Ok", record({ scheme: "https", host: "client.example", port: tag("None"), path: "/cb", query: tag("Some", ""), userinfo: false, fragment: false })),
    );
    const withEmptyFragment = parse("https://client.example/cb#");
    expect(withEmptyFragment).toMatchObject({ payload: { fields: { fragment: true } } });
  });

  it("部品を元の形に組み立て直すと、元の文字列に一致する", () => {
    for (const [, value] of redirectRepresentatives) {
      const parts = parse(value);
      if (typeof parts !== "object" || !("tag" in parts) || parts.payload === undefined || typeof parts.payload !== "object" || !("fields" in parts.payload)) {
        throw new Error(`解釈に失敗しました: ${value}`);
      }
      const f = parts.payload.fields;
      const port = f.port;
      const query = f.query;
      const authority = f.host === "" ? "" : `//${String(f.host)}${typeof port === "object" && "payload" in port ? `:${String(port.payload)}` : ""}`;
      const q = typeof query === "object" && "payload" in query ? `?${String(query.payload)}` : "";
      expect(`${String(f.scheme)}:${authority}${String(f.path)}${q}`, value).toBe(value);
    }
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

  const rebuilt = (parts: Value): string => {
    if (typeof parts !== "object" || !("fields" in parts)) throw new Error("レコードではありません");
    const f = parts.fields;
    const port = f.port;
    const query = f.query;
    const userinfo = f.userinfo === true ? "user@" : "";
    const portText = typeof port === "object" && "payload" in port ? `:${String(port.payload)}` : "";
    const queryText = typeof query === "object" && "payload" in query ? `?${String(query.payload)}` : "";
    const fragment = f.fragment === true ? "#" : "";
    return `${String(f.scheme)}://${userinfo}${String(f.host)}${portText}${String(f.path)}${queryText}${fragment}`;
  };

  it("解釈できた URI は、部品を元の形に組み立て直すと、元の文字列に一致する。userinfo とフラグメントの中身を除く", () => {
    let interpreted = 0;
    for (const uri of corpus) {
      const parts = parsed(uri);
      if (parts === undefined) continue;
      interpreted += 1;
      const withoutUserinfo = uri.replace("user@", "");
      const withoutFragment = withoutUserinfo.replace(/#.*$/u, "");
      const original = rebuilt(parts);
      expect(original.replace("user@", "").replace(/#$/u, ""), uri).toBe(withoutFragment);
    }
    expect(interpreted).toBeGreaterThan(100);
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
