import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { sessionModule } from "../models/session/index.ts";
import { mutants } from "../models/session/mutants.ts";
import { generatedDir, scopeFileName } from "../src/cli/paths.ts";
import { outcomeOf, parseTlcConfig } from "../src/cli/tlc.ts";
import { check } from "../src/check/check.ts";
import type { CheckErrorKind } from "../src/check/check.ts";
import { int, setLit } from "../src/dsl/core.ts";
import type { Module, ScopeDef } from "../src/ir/ir.ts";
import { Ident } from "../src/ir/name.ts";
import { CodeVerifier } from "../models/session/types.ts";
import { generateScopeQuints } from "../src/pipeline.ts";
import { actorOnlyReads, assignedVars } from "../src/scope/actor-only.ts";
import { applyScope } from "../src/scope/apply.ts";
import { auditScopes } from "../src/scope/audit.ts";
import { isKnownViolated } from "../src/scope/known.ts";

describe("検査範囲", () => {
  it("静的検査を通り、変異と不変条件の割り当てに漏れがない", () => {
    const r = check(sessionModule);
    expect(r.ok ? [] : r.error).toEqual([]);
    expect(auditScopes(sessionModule, mutants)).toEqual([]);
  });

  it("登場人物のアクションだけが変える状態変数を読む不変条件の変異は、その状態変数を変える検査範囲で判定する", () => {
    const dependent = mutants.flatMap((x) => {
      const vars = actorOnlyReads(x.apply(sessionModule), x.target);
      return vars.length === 0 ? [] : [{ name: x.name, target: x.target, vars }];
    });
    expect(dependent.length).toBeGreaterThan(0);
    for (const { name, target, vars } of dependent) {
      const judging = sessionModule.scopes.filter(
        (s) => s.mutants.some((n) => n === name) && s.invariants.some((n) => n === target) && !isKnownViolated([s], target),
      );
      const changing = judging.filter((s) => {
        const assigned = assignedVars(applyScope(sessionModule, s).actions);
        return vars.every((v) => assigned.has(v));
      });
      expect(changing.map((s) => s.name), name).not.toEqual([]);
    }
  });

  it("検査範囲を適用しても、元のモジュールは変わらない", () => {
    const before = JSON.stringify(sessionModule);
    for (const scope of sessionModule.scopes) applyScope(sessionModule, scope);
    expect(JSON.stringify(sessionModule)).toBe(before);
  });

  it("scope ごとの生成物は決定的で、コミット済みの generated/quint と一致する", () => {
    const expected = new Set<string>(["session.qnt"]);
    for (const scope of sessionModule.scopes) {
      const a = generateScopeQuints(sessionModule, scope);
      const b = generateScopeQuints(sessionModule, scope);
      expect(a.ok && b.ok, scope.name).toBe(true);
      if (a.ok && b.ok) {
        expect(a.value.map((g) => g.output.source), scope.name).toEqual(b.value.map((g) => g.output.source));
        for (const g of a.value) {
          const name = scopeFileName(scope.name, g.suffix);
          expected.add(name);
          expect(fs.readFileSync(path.join(generatedDir, name), "utf8"), name).toBe(g.output.source);
        }
      }
    }
    expect(fs.readdirSync(generatedDir).filter((n) => n.endsWith(".qnt")).sort()).toEqual([...expected].sort());
  });

  it("scope の値は、モデル全体の値の集合に含まれる", () => {
    const universe = new Map(sessionModule.consts.filter((c) => c.role === "choice").map((c) => [c.name, c.value]));
    for (const scope of sessionModule.scopes) {
      expect(scope.values.map((v) => v.name).sort(), scope.name).toEqual([...universe.keys()].sort());
    }
  });

  it("scope の不変条件は、規則と不変条件の定義を共有する", () => {
    const base = generateScopeQuints(sessionModule, sessionModule.scopes[1] ?? never());
    const other = generateScopeQuints(sessionModule, sessionModule.scopes[2] ?? never());
    expect(base.ok && other.ok).toBe(true);
    if (base.ok && other.ok) {
      const defs = (s: string, name: string): string | undefined => s.split("\n").find((l) => l.startsWith(`  pure def ${name}(`));
      const first = base.value[0] ?? never();
      const second = other.value[0] ?? never();
      expect(defs(first.output.source, "authorize")).toBe(defs(second.output.source, "authorize"));
    }
  });
});

const never = (): never => {
  throw new Error("検査範囲がありません");
};

describe("検査範囲の静的検査", () => {
  const first = sessionModule.scopes[0] ?? never();
  const kinds = (scope: ScopeDef): readonly CheckErrorKind[] => {
    const m: Module = { ...sessionModule, scopes: [scope] };
    const r = check(m);
    return r.ok ? [] : r.error.map((e) => e.kind);
  };
  const name = (s: string) => {
    const r = Ident.parse(s);
    if (!r.ok) throw new Error(s);
    return r.value;
  };

  it("値を与えていない定数を検出する", () => {
    expect(kinds({ ...first, values: first.values.slice(1) })).toContain("invalidScope");
  });

  it("モデル全体の値の集合に無い値を検出する", () => {
    const outside = first.values.map((v) =>
      v.name === "codeValues" ? { name: v.name, value: setLit(CodeVerifier, CodeVerifier.lit("x")).expr } : v);
    expect(kinds({ ...first, values: outside })).toContain("typeMismatch");
    const wrongTime = first.values.map((v) => (v.name === "maxTime" ? { name: v.name, value: setLit(CodeVerifier).expr } : v));
    expect(kinds({ ...first, values: wrongTime })).toContain("typeMismatch");
    expect(kinds({ ...first, values: [...first.values, { name: name("maxTime"), value: int(1).expr }] })).toContain("invalidScope");
  });

  it("存在しないアクションと不変条件を検出する", () => {
    expect(kinds({ ...first, actions: [name("missingAction")] })).toContain("invalidScope");
    expect(kinds({ ...first, invariants: [name("missingInvariant")] })).toContain("invalidScope");
    expect(kinds({ ...first, reaches: [] })).toContain("invalidScope");
  });
});

describe("型の制約の根拠", () => {
  it("code_verifier の長さと文字集合に、RFC 7636 の形式の要求を根拠として持つ", () => {
    const verifier = sessionModule.types.find((t) => t.name === "CodeVerifier");
    expect(verifier?.kind === "string" && verifier.constraint?.basis.map((b) => b.id)).toEqual(["rfc7636/code-verifier/format"]);
  });
});

describe("TLC の出力の解釈", () => {
  it("全状態を探索した結果から状態数と深さを読む", () => {
    const out = "[TLC] Running\n162 states generated, 97 distinct states found, 0 states left on queue.\nThe depth of the complete state graph search is 7.\n[ok] No violation found";
    expect(outcomeOf(out, false)).toEqual({ kind: "exhausted", generated: 162, distinct: 97, depth: 7 });
  });

  it("時間切れでは、最後の進捗から調べ終えた深さを読む", () => {
    const out = "Progress(3) at 2026-12-30 01:39:10: 44,269,719 states generated (8,439,308 s/min), 5,584,834 distinct states found (1,064,778 ds/min), 5,581,047 states left on queue.";
    expect(outcomeOf(out, true)).toEqual({ kind: "partial", generated: 44269719, distinct: 5584834, depth: 2 });
  });

  it("違反と到達を区別する", () => {
    expect(outcomeOf("Invariant q_inv is violated.\n[violation] Found an issue", false)).toEqual({ kind: "violated", invariant: "q_inv" });
    expect(outcomeOf("[observed] Observed reachLogin", false)).toEqual({ kind: "observed" });
  });

  it("設定の JSON を検証する", () => {
    expect(parseTlcConfig('{"workers":2,"maxHeap":"-Xmx2G"}').ok).toBe(true);
    expect(parseTlcConfig('{"workers":0}').ok).toBe(false);
    expect(parseTlcConfig('{"maxHeap":"4G"}').ok).toBe(false);
    expect(parseTlcConfig('{"threads":2}').ok).toBe(false);
    expect(parseTlcConfig("[]").ok).toBe(false);
  });
});
