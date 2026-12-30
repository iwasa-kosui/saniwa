import { Ty } from "../ir/ir.ts";
import type { Expr, Module } from "../ir/ir.ts";
import { walkExpr } from "../ir/transform.ts";
import { Requirement } from "../ir/provenance.ts";
import type { CheckErrorKind } from "./check.ts";

type Fail = (kind: CheckErrorKind, location: string, message: string) => void;

const constraintIdsIn = (e: Expr): ReadonlySet<string> => {
  const found = new Set<string>();
  walkExpr(e, (x) => {
    if (x.kind === "constraint") found.add(x.constraint.id);
    if (x.kind === "match") {
      if (x.constraint !== undefined) found.add(x.constraint.id);
      for (const b of x.branches) if (b.constraint !== undefined) found.add(b.constraint.id);
    }
  });
  return found;
};

export const checkRules = (m: Module, fail: Fail): void => {
  const fns = new Map(m.fns.map((f) => [f.name as string, f]));
  const types = new Map(m.types.map((t) => [t.name as string, t]));

  const publicNames = new Set<string>();
  for (const name of m.publicFns) {
    if (!fns.has(name)) fail("undefinedReference", `公開する関数 ${name}`, "関数が定義されていません");
    if (publicNames.has(name)) fail("duplicateName", `公開する関数 ${name}`, "公開する関数が重複しています");
    publicNames.add(name);
  }

  for (const r of m.configRules) {
    const loc = `設定の条件 ${r.fn}`;
    const target = m.consts.find((c) => c.name === r.const);
    const f = fns.get(r.fn);
    if (target?.role !== "fixed") fail("undefinedReference", loc, `値を固定した定数 ${r.const} がありません`);
    if (f === undefined) fail("undefinedReference", loc, "関数が定義されていません");
    const [p, ...rest] = f?.params ?? [];
    if (target === undefined || f === undefined) continue;
    if (p === undefined || rest.length > 0 || !Ty.equals(p.ty, target.ty) || f.returns.kind !== "bool") fail("invalidRule", loc, `定数 ${r.const} の値を1つ受け取り、Bool を返す関数でなければなりません`);
  }

  const membersByIds = new Map<string, Set<string>>();
  const ruleIds = new Set<string>();
  const ruleFns = new Set<string>();
  for (const rs of m.ruleSets) {
    const loc = `規則の集まり ${rs.fn}`;
    if (ruleFns.has(rs.fn)) fail("duplicateName", loc, "同じ関数の規則の集まりが複数あります");
    ruleFns.add(rs.fn);
    const f = fns.get(rs.fn);
    if (f === undefined) {
      fail("undefinedReference", loc, "関数が定義されていません");
      continue;
    }
    const ids = types.get(rs.ids);
    if (ids?.kind !== "enum") fail("invalidRule", loc, `規則の識別子の型 ${rs.ids} は列挙型でなければなりません`);
    const findings = types.get(rs.findings);
    if (findings?.kind !== "record") fail("invalidRule", loc, `違反の集まりの型 ${rs.findings} はレコード型でなければなりません`);
    else {
      for (const field of ["violations", "warnings", "unevaluated"]) {
        const t = findings.fields.find((x) => x.name === field)?.ty;
        const ok = t?.kind === "set" && t.elem.kind === "named" && t.elem.name === rs.ids;
        if (!ok) fail("invalidRule", loc, `違反の集まりの項目 ${field} は ${rs.ids} の集合でなければなりません`);
      }
      if (findings.fields.length !== 3) fail("invalidRule", loc, "違反の集まりは violations、warnings、unevaluated の3項目だけを持たなければなりません");
    }
    if (f.returns.kind !== "named" || f.returns.name !== rs.findings) fail("invalidRule", loc, `戻り値の型が違反の集まりの型 ${rs.findings} と一致しません`);

    const members = membersByIds.get(rs.ids) ?? new Set<string>();
    const used = constraintIdsIn(f.body);
    const required = new Set(rs.rules.map((r) => r.member as string));
    if (rs.gate !== undefined && !required.has(rs.gate)) fail("invalidRule", loc, `規則 ${rs.gate} が規則の集まりにありません`);
    for (const r of rs.rules) {
      const rloc = `規則 ${r.member} (${r.constraint.id})`;
      if (ids?.kind === "enum" && !ids.members.includes(r.member)) fail("invalidRule", rloc, `${rs.ids} に値 ${r.member} がありません`);
      if (members.has(r.member)) fail("duplicateName", rloc, "規則の識別子の値が重複しています");
      members.add(r.member);
      if (ruleIds.has(r.constraint.id)) fail("duplicateName", rloc, "制約の識別子が複数の規則で使われています");
      ruleIds.add(r.constraint.id);
      if (!used.has(r.constraint.id)) fail("invalidRule", rloc, `関数 ${rs.fn} の本体が、この規則の制約を使っていません`);
      if (r.gated && rs.gate === undefined) fail("invalidRule", rloc, "前提の規則が無いのに、前提に依存する規則になっています");
      if (rs.gate !== undefined && r.member === rs.gate) {
        if (r.severity !== "violation") fail("invalidRule", rloc, "前提の規則は違反でなければなりません。警告にすると、評価できない後続の規則を確定できません");
        if (r.gated) fail("invalidRule", rloc, "前提の規則自体が、前提に依存してはなりません");
      }
      if (r.severity === "warning") {
        for (const b of r.constraint.basis) {
          if (b.kind !== "requirement") continue;
          const req = m.requirements.find((x) => x.id === b.id);
          if (req !== undefined && Requirement.effectiveObligation(m.requirements, req) === "必須") {
            fail("invalidRule", rloc, `必須の要求 ${b.id} を根拠にする規則を、警告にできません。違反にしてください`);
          }
        }
      }
    }
    membersByIds.set(rs.ids, members);
  }
  for (const [idsName, members] of membersByIds) {
    const ids = types.get(idsName);
    if (ids?.kind !== "enum") continue;
    for (const member of ids.members) {
      if (!members.has(member)) fail("invalidRule", `型 ${idsName}`, `値 ${member} を評価する規則がありません`);
    }
  }
};
