import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { sessionModule } from "../models/session/index.ts";
import { mutants } from "../models/session/mutants.ts";
import { check } from "../src/check/check.ts";
import { referenceExterns, evaluateFn, key } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import { collectConstraints } from "../src/ir/constraints.ts";
import type { Expr, Module } from "../src/ir/ir.ts";
import { walkExpr } from "../src/ir/transform.ts";
import { generateQuint, generateReport } from "../src/pipeline.ts";
import { generatedDir } from "../src/cli/paths.ts";

const callsOf = (e: Expr): string[] => {
  const found: string[] = [];
  walkExpr(e, (x) => {
    if (x.kind === "call") found.push(x.fn);
  });
  return found;
};

const fnBody = (m: Module, name: string): Expr => {
  const f = m.fns.find((x) => x.name === name);
  if (f === undefined) throw new Error(`関数 ${name} がありません`);
  return f.body;
};

const generated = (m: Module) => {
  const r = generateQuint(m);
  if (!r.ok) throw new Error(JSON.stringify(r.error));
  return r.value;
};

describe("セッションのモデル", () => {
  it("静的検査を通る", () => {
    const r = check(sessionModule);
    expect(r.ok ? [] : r.error).toEqual([]);
  });

  it("すべての不変条件に根拠がある", () => {
    for (const i of sessionModule.invariants) expect(i.constraint.basis.length, i.name).toBeGreaterThan(0);
  });

  it("操作の順序は条文ではなく設計判断として記録する", () => {
    const order = collectConstraints(sessionModule).filter((u) => u.meta.id.startsWith("session/operation-order/"));
    expect(order).toHaveLength(4);
    for (const u of order) expect(u.meta.basis.map((b) => [b.kind, b.id])).toEqual([["decision", "saniwa/operation/order"]]);
  });

  it("生成物は決定的で、コミット済みの generated/quint と一致する", () => {
    const a = generated(sessionModule);
    const b = generated(sessionModule);
    expect(a.source).toBe(b.source);
    expect(fs.readFileSync(path.join(generatedDir, "session.qnt"), "utf8")).toBe(a.source);
    const report = generateReport(sessionModule);
    expect(report.ok).toBe(true);
    expect(fs.readFileSync(path.join(generatedDir, "session.unchecked.md"), "utf8")).toBe(report.ok ? report.value : "");
  });
});

describe("具体定義の保持", () => {
  it("S256 は BASE64URL(SHA256(ASCII(code_verifier))) の合成として中間表現に残る", () => {
    const body = fnBody(sessionModule, "s256Challenge");
    expect(callsOf(body)).toEqual(["base64url", "sha256", "asciiBytes"]);
    const externs = sessionModule.externs.map((x) => [x.name, x.runtime]);
    expect(externs).toEqual([
      ["asciiBytes", "std.ascii"],
      ["sha256", "std.sha256"],
      ["base64url", "std.base64url"],
      ["interpretUri", "std.uri.parse"],
      ["interpretServerUri", "std.uri.parse"],
      ["digestCode", "std.digest"],
      ["digestToken", "std.digest"],
      ["digestBrowser", "std.digest"],
      ["digestRequest", "std.digest"],
      ["digestClientSecret", "std.digest"],
      ["interpretClientIdentifier", "std.uri.parse"],
    ]);
  });

  it("prompt の分解は空白区切りの列の畳み込みとして中間表現に残る", () => {
    const kinds: string[] = [];
    walkExpr(fnBody(sessionModule, "parsePrompt"), (e) => kinds.push(e.kind));
    expect(kinds).toContain("split");
    expect(kinds).toContain("listFold");
    const split = [] as string[];
    walkExpr(fnBody(sessionModule, "parsePrompt"), (e) => {
      if (e.kind === "split") split.push(e.separator);
    });
    expect(split).toEqual([" "]);
  });

  it("redirect_uri の照合は完全一致として中間表現に残る", () => {
    const body = fnBody(sessionModule, "uriExactMatch");
    const inner = body.kind === "constraint" ? body.body : body;
    expect(inner.kind === "binary" && inner.op).toBe("eq");
  });

  it("文字列型の制約を中間表現に保持する", () => {
    const verifier = sessionModule.types.find((t) => t.name === "CodeVerifier");
    expect(verifier).toMatchObject({ kind: "string", charset: "unreserved", minLength: 43, maxLength: 128 });
    const uri = sessionModule.types.find((t) => t.name === "RedirectUri");
    expect(uri).toMatchObject({ kind: "uri" });
    expect(uri).not.toHaveProperty("schemes");
  });

  it("http を許さない規則は、要求どおりの適用と、機密クライアントの MAY を適用しない厳しい扱いを区別し、独自スキームを許さない規則は設計判断とする", () => {
    const rule = (id: string) => {
      const found = sessionModule.ruleSets.flatMap((rs) => rs.rules).find((r) => r.constraint.id === id);
      if (found === undefined) throw new Error(`規則 ${id} がありません`);
      return found;
    };
    const noHttp = rule("session/registration/web-no-http");
    expect(noHttp.severity).toBe("violation");
    const required = noHttp.constraint.basis.find((b) => b.id === "rfc9700/redirect-uri/no-http");
    expect(required?.kind === "requirement" && required.treatment.kind).toBe("asRequired");
    expect(sessionModule.requirements.find((r) => r.id === "rfc9700/redirect-uri/no-http")?.statement.level).toBe("MUST NOT");
    const confidential = noHttp.constraint.basis.find((b) => b.id === "oidc-core/redirect-uri/http-confidential");
    expect(confidential?.kind === "requirement" && confidential.treatment.kind).toBe("stricter");
    expect(sessionModule.requirements.find((r) => r.id === "oidc-core/redirect-uri/http-confidential")?.statement.level).toBe("MAY");
    expect(noHttp.constraint.basis.filter((b) => b.kind === "decision").map((b) => b.id)).toEqual(["saniwa/redirect-uri/http-follow-rfc9700"]);
    const custom = rule("session/registration/web-no-custom-scheme");
    expect(custom.constraint.basis.filter((b) => b.kind === "decision").map((b) => b.id)).toEqual(["saniwa/redirect-uri/no-custom-scheme"]);
  });

  it("ピリオドを含まない独自スキームの拒否は、SHOULD を必ず適用する厳しい扱いにする", () => {
    const period = sessionModule.ruleSets.flatMap((rs) => rs.rules).find((r) => r.constraint.id === "session/registration/native-scheme-has-period");
    const reject = period?.constraint.basis.find((b) => b.id === "rfc8252/registration/reject-scheme-without-period");
    expect(reject?.kind === "requirement" && reject.treatment.kind).toBe("stricter");
    expect(sessionModule.requirements.find((r) => r.id === "rfc8252/registration/reject-scheme-without-period")?.statement.level).toBe("SHOULD");
    expect(period?.severity).toBe("violation");
  });

  it("localhost は NOT RECOMMENDED なので、許容して警告にする", () => {
    const localhost = sessionModule.ruleSets.flatMap((rs) => rs.rules).find((r) => r.constraint.id === "session/registration/native-localhost-warned");
    expect(localhost?.severity).toBe("warning");
    expect(sessionModule.requirements.find((r) => r.id === "rfc8252/loopback/localhost-discouraged")?.statement.level).toBe("NOT RECOMMENDED");
  });

  it("食い違う要求のうち、より厳しいものに従う判断と、食い違いを許す判断を設計判断に記録する", () => {
    const decision = (id: string) => sessionModule.decisions.find((d) => d.id === id);
    expect(decision("saniwa/redirect-uri/http-follow-rfc9700")?.relates).toEqual([
      "oidc-core/redirect-uri/http-confidential",
      "rfc9700/redirect-uri/no-http",
    ]);
    expect(decision("saniwa/redirect-uri/native-allows-https")?.relates).toEqual([
      "oidc-dcr/application-type/native-schemes",
      "rfc8252/claimed-https/prefer",
    ]);
    expect(decision("saniwa/redirect-uri/localhost-port-exception")?.reason).toContain("localhost");
    expect(decision("saniwa/redirect-uri/no-userinfo")?.reason).toContain("userinfo");
    expect(decision("saniwa/client/application-type-not-client-type")?.reason).toContain("client type");
  });
});

describe("コードの発行の完了", () => {
  const variant = (tag: string, payload?: Value): Value => (payload === undefined ? { kind: "variant", tag } : { kind: "variant", tag, payload });
  const record = (fields: Readonly<Record<string, Value>>): Value => ({ kind: "record", fields });
  const none = variant("None");
  const requestIn = (state: Value): Value =>
    record({ client: "c1", binding: "h1", prompts: { kind: "set", items: [] }, scopes: { kind: "set", items: [variant("Openid")] }, maxAge: none, idTokenHint: none, state });
  const context = record({ accounts: { kind: "set", items: [] }, session: { kind: "map", entries: [] }, consents: { kind: "set", items: [] } });

  it.each([
    ["操作待ち", variant("Pending", record({ selected: none, done: { kind: "set", items: [] }, authenticated: none }))],
    ["発行済み", variant("Issued", "code")],
    ["失敗", variant("Failed", variant("Redirected", variant("AccessDenied")))],
  ] as const)("リクエストの Cookie が無いか一致しなければ、リクエストが%sでも WrongBrowser を返す", (_, state) => {
    for (const presented of [none, variant("Some", "h2")]) {
      const r = evaluateFn(sessionModule, referenceExterns, "completeRequest", [requestIn(state), presented, context, 0, "code"]);
      expect(r.ok && key(r.value)).toBe(key(variant("Err", variant("WrongBrowser"))));
    }
  });
});

describe("抽象が具体定義と一致する", () => {
  const abstractionBody = (name: string): Expr => {
    const a = sessionModule.fnAbstractions.find((x) => x.fn === name);
    if (a === undefined) throw new Error(`抽象 ${name} がありません`);
    return a.body;
  };
  const repsOf = (type: string) => {
    const a = sessionModule.typeAbstractions.find((x) => x.concrete === type);
    return a?.kind === "representatives" ? a.representatives : [];
  };

  it("S256 の対応表が、参照実装の計算と一致する", () => {
    for (const rep of repsOf("CodeVerifier")) {
      const concrete = evaluateFn(sessionModule, referenceExterns, "s256Challenge", [rep.value]);
      const abstract = evaluateFn(sessionModule, referenceExterns, "s256Challenge", [rep.value], abstractionBody("s256Challenge"));
      expect(concrete.ok && abstract.ok, rep.label).toBe(true);
      if (concrete.ok && abstract.ok) {
        expect(key(abstract.value), rep.label).toBe(key(concrete.value));
        expect(repsOf("CodeChallenge").some((c) => c.value === concrete.value)).toBe(true);
      }
    }
  });

  it("RFC 7636 の付録の組が S256 の計算と一致する", () => {
    const r = evaluateFn(sessionModule, referenceExterns, "s256Challenge", ["dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"]);
    expect(r.ok && r.value).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  });

  it("prompt の対応表が、具体定義の分解と一致する", () => {
    for (const rep of repsOf("PromptParam")) {
      const concrete = evaluateFn(sessionModule, referenceExterns, "parsePrompt", [rep.value]);
      const abstract = evaluateFn(sessionModule, referenceExterns, "parsePrompt", [rep.value], abstractionBody("parsePrompt"));
      expect(concrete.ok && abstract.ok, rep.label).toBe(true);
      if (concrete.ok && abstract.ok) expect(key(abstract.value), rep.label).toBe(key(concrete.value));
    }
  });

  it("prompt の分解は未知の値と、大文字小文字の違いと、連続した空白を拒否する", () => {
    const failing: Value[] = ["bogus", "LOGIN", "login  consent", " login", "login "];
    for (const raw of failing) {
      const r = evaluateFn(sessionModule, referenceExterns, "parsePrompt", [raw]);
      expect(r.ok && typeof r.value === "object" && "tag" in r.value && r.value.tag, String(raw)).toBe("Err");
    }
  });
});

describe("抽象の宣言が無いときの Quint の生成", () => {
  const without = (m: Module, f: (m: Module) => Module) => generateQuint(f(m));

  it("S256 の関数の抽象が無ければ、外部関数の名前を示して失敗する", () => {
    const r = without(sessionModule, (m) => ({ ...m, fnAbstractions: m.fnAbstractions.filter((a) => a.fn !== "s256Challenge") }));
    expect(r.ok).toBe(false);
    if (!r.ok && r.error.stage === "emit") {
      const targets = r.error.errors.map((e) => e.target);
      expect(targets).toContain("外部関数 asciiBytes");
      expect(targets).toContain("外部関数 sha256");
      expect(targets).toContain("外部関数 base64url");
      expect(r.error.errors.every((e) => e.reason.length > 0)).toBe(true);
    }
  });

  it("prompt の関数の抽象が無ければ、分解の式を持つ関数の名前を示して失敗する", () => {
    const r = without(sessionModule, (m) => ({ ...m, fnAbstractions: m.fnAbstractions.filter((a) => a.fn !== "parsePrompt") }));
    expect(r.ok).toBe(false);
    if (!r.ok && r.error.stage === "emit") {
      expect(r.error.errors.map((e) => e.target)).toContain("関数 parsePrompt");
    }
  });

  it("型の抽象が無ければ、型の名前を示して失敗する", () => {
    for (const type of ["RedirectUri", "CodeVerifier", "CodeChallenge", "PromptParam", "Duration"]) {
      const r = without(sessionModule, (m) => ({ ...m, typeAbstractions: m.typeAbstractions.filter((a) => a.concrete !== type) }));
      expect(r.ok, type).toBe(false);
      if (!r.ok && r.error.stage === "emit") expect(r.error.errors.map((e) => e.target), type).toContain(`型 ${type}`);
    }
  });

  it("text と multilineText の型も、抽象が無ければ失敗し、抽象があれば検査から外れた内容に制約を示す", () => {
    for (const charset of ["text", "multilineText"] as const) {
      const changed: Module = {
        ...sessionModule,
        types: sessionModule.types.map((t) => (t.kind === "string" && t.name === "Nonce" ? { ...t, charset, notBlank: true } : t)),
      };
      const item = generated(changed).unchecked.find((u) => u.category === "型の抽象" && u.target === "Nonce");
      expect(item?.text, charset).toContain(`文字集合 ${charset} (`);
      expect(item?.text, charset).toContain("空と、空白や表示されない文字だけの値は不可");
      const r = without(changed, (m) => ({ ...m, typeAbstractions: m.typeAbstractions.filter((a) => a.concrete !== "Nonce") }));
      expect(r.ok, charset).toBe(false);
      if (!r.ok && r.error.stage === "emit") expect(r.error.errors.map((e) => e.target), charset).toContain("型 Nonce");
      else expect.fail(charset);
    }
  });

  it("名前つきの書式を持つ型も、抽象が無ければ失敗し、抽象があれば検査から外れた内容に書式を示す", () => {
    const samples = { birthdate: (i: number) => `${1990 + i}-04-01`, e164: (i: number) => `+1202555${String(100 + i).padStart(4, "0")}` };
    for (const format of ["birthdate", "e164"] as const) {
      const changed: Module = {
        ...sessionModule,
        types: sessionModule.types.map((t) => (t.kind === "string" && t.name === "UriQuery" ? { ...t, format } : t)),
        typeAbstractions: sessionModule.typeAbstractions.map((a) =>
          a.kind === "representatives" && a.concrete === "UriQuery"
            ? { ...a, representatives: a.representatives.map((x, i) => ({ ...x, value: samples[format](i) })) }
            : a),
      };
      const item = generated(changed).unchecked.find((u) => u.category === "型の抽象" && u.target === "UriQuery");
      expect(item?.text, format).toContain(`書式 ${format} (`);
      const r = without(changed, (m) => ({ ...m, typeAbstractions: m.typeAbstractions.filter((a) => a.concrete !== "UriQuery") }));
      expect(r.ok, format).toBe(false);
      if (!r.ok && r.error.stage === "emit") expect(r.error.errors.map((e) => e.target), format).toContain("型 UriQuery");
      else expect.fail(format);
    }
  });

  it("代表値に無い文字列リテラルがあれば失敗する", () => {
    const r = without(sessionModule, (m) => ({
      ...m,
      typeAbstractions: m.typeAbstractions.map((a) =>
        a.kind === "representatives" && a.concrete === "RedirectUri"
          ? { ...a, representatives: a.representatives.filter((x) => x.label !== "uri_callback_slash") }
          : a),
    }));
    expect(r.ok).toBe(false);
  });
});

describe("検査から外れた内容の一覧", () => {
  const { unchecked, uncheckedReport } = generated(sessionModule);

  it("関数の抽象ごとに、置換した具体定義と計算を挙げる", () => {
    const s256 = unchecked.find((u) => u.category === "関数の抽象" && u.target === "s256Challenge");
    expect(s256?.text).toContain("外部関数 asciiBytes、sha256、base64url");
    const prompt = unchecked.find((u) => u.category === "関数の抽象" && u.target === "parsePrompt");
    expect(prompt?.text).toContain("promptOfToken");
  });

  it("型の抽象ごとに、代表値の数と範囲外の内容を挙げる", () => {
    const uri = unchecked.find((u) => u.category === "型の抽象" && u.target === "RedirectUri");
    expect(uri?.text).toContain("代表値 12 個");
    expect(uri?.text).toContain("パーセントエンコード");
    const verifier = unchecked.find((u) => u.category === "型の抽象" && u.target === "CodeVerifier");
    expect(verifier?.text).toContain("長さ 43 から 128");
  });

  it("一覧を Markdown に出力する", () => {
    expect(uncheckedReport).toContain("## 型の抽象");
    expect(uncheckedReport).toContain("## 関数の抽象");
    expect(uncheckedReport).toContain("- s256Challenge:");
  });

  it("縮約で除いたものと、scope の値の絞り込みで検査から外れるものを、別の節に分けて書く", () => {
    const report = generateReport(sessionModule);
    const text = report.ok ? report.value : "";
    const narrowed = text.indexOf("## scope の値の絞り込みで検査から外れるもの (判定に影響する)");
    const reduced = text.indexOf("## 影響錐の縮約で除いたもの (判定に影響しない)");
    expect(narrowed).toBeGreaterThan(-1);
    expect(reduced).toBeGreaterThan(narrowed);
    expect(text.slice(narrowed, reduced)).not.toContain("除いた状態変数");
    expect(text.slice(reduced)).toContain("除いた状態変数");
    for (const scope of sessionModule.scopes) expect(text.slice(reduced), scope.name).toContain(`### ${scope.name}`);
  });
});

describe("変異", () => {
  it("すべての変異は静的検査と生成を通り、生成物が変わる", () => {
    const base = generated(sessionModule).source;
    for (const mutant of mutants) {
      const mutated = mutant.apply(sessionModule);
      const r = generateQuint(mutated, { coverage: false });
      expect(r.ok, mutant.name).toBe(true);
      if (r.ok) expect(r.value.source, mutant.name).not.toBe(base);
    }
  });

  it("すべての不変条件に、対応する変異がある", () => {
    const targets = new Set(mutants.map((m) => m.target));
    for (const i of sessionModule.invariants) expect(targets.has(i.name), i.name).toBe(true);
  });
});
