import type { Expr, FnDef, Module, Ty as TyType } from "../ir/ir.ts";
import type { Ident } from "../ir/name.ts";
import { children, walkExpr } from "../ir/transform.ts";

export type HiddenJudgement = { readonly fn: Ident; readonly message: string };
export type ExceptionRecord = { readonly fn: Ident; readonly reason: string };

export type JudgementReport = {
  readonly problems: readonly HiddenJudgement[];
  readonly exceptions: readonly ExceptionRecord[];
};

const mentionsBoolOrResult = (t: TyType): boolean => {
  switch (t.kind) {
    case "bool":
    case "result":
      return true;
    case "int":
    case "named":
      return false;
    case "set":
    case "list":
      return mentionsBoolOrResult(t.elem);
    case "map":
      return mentionsBoolOrResult(t.key) || mentionsBoolOrResult(t.value);
    case "option":
      return mentionsBoolOrResult(t.inner);
  }
};

const atomicOps: ReadonlySet<string> = new Set(["eq", "neq", "lt", "le", "gt", "ge"]);
const combinatorOps: ReadonlySet<string> = new Set(["and", "or", "implies"]);

const isAtomicJudgement = (e: Expr): boolean => {
  switch (e.kind) {
    case "binary":
      return atomicOps.has(e.op);
    case "contains":
      return true;
    case "quantify":
      return e.op !== "mapSet";
    default:
      return false;
  }
};

const createsFailure = (e: Expr): boolean => e.kind === "err" && e.value.kind !== "ref" && e.value.kind !== "field";

const hasConstraint = (e: Expr): boolean => {
  let found = false;
  walkExpr(e, (x) => {
    if (x.kind === "constraint") found = true;
  });
  return found;
};

const callsOf = (e: Expr): readonly Ident[] => {
  const found: Ident[] = [];
  walkExpr(e, (x) => {
    if (x.kind === "call") found.push(x.fn);
  });
  return found;
};

const containsJudgement = (e: Expr): boolean => {
  let found = false;
  walkExpr(e, (x) => {
    if (x.kind === "if" || x.kind === "constraint" || isAtomicJudgement(x) || createsFailure(x)) found = true;
  });
  return found;
};

type Walk = { readonly covered: boolean; readonly underBranch: boolean };

const uncoveredIn = (
  body: Expr,
  carries: (cond: Expr) => boolean,
): readonly string[] => {
  const found: string[] = [];
  const go = (e: Expr, w: Walk): void => {
    switch (e.kind) {
      case "constraint":
        go(e.body, { covered: true, underBranch: w.underBranch });
        return;
      case "if": {
        const decided = w.covered || carries(e.cond);
        if (!decided) found.push("if の条件が制約を含まず、制約を呼んでもいません");
        go(e.cond, w);
        go(e.whenTrue, { covered: w.covered, underBranch: w.underBranch || decided });
        go(e.whenFalse, { covered: w.covered, underBranch: w.underBranch || decided });
        return;
      }
      case "match": {
        go(e.scrutinee, w);
        const decided = w.covered || carries(e.scrutinee);
        for (const b of e.branches) go(b.body, { covered: w.covered, underBranch: w.underBranch || decided });
        return;
      }
      case "err":
        if (createsFailure(e) && !w.covered && !w.underBranch) {
          found.push("失敗の作成が、制約を含む分岐の中にありません");
        }
        go(e.value, w);
        return;
      default:
        if (isAtomicJudgement(e) && !w.covered) found.push(`${describe(e)} が制約の外にあります`);
        for (const c of children(e)) go(c, w);
    }
  };
  go(body, { covered: false, underBranch: false });
  return found;
};

const describe = (e: Expr): string => {
  switch (e.kind) {
    case "binary":
      return `比較 ${e.op}`;
    case "contains":
      return "contains";
    case "quantify":
      return `量化 ${e.op}`;
    default:
      return e.kind;
  }
};

export const analyzeJudgement = (m: Module): JudgementReport => {
  const fns = new Map<Ident, FnDef>(m.fns.map((f): [Ident, FnDef] => [f.name, f]));

  const holders = new Set<Ident>();
  for (let changed = true; changed;) {
    changed = false;
    for (const f of m.fns) {
      if (holders.has(f.name) || f.exception !== undefined) continue;
      if (hasConstraint(f.body) || callsOf(f.body).some((c) => holders.has(c))) {
        holders.add(f.name);
        changed = true;
      }
    }
  }

  const carries = (cond: Expr): boolean => {
    switch (cond.kind) {
      case "bool":
      case "constraint":
        return true;
      case "call":
        return holders.has(cond.fn);
      case "not":
        return carries(cond.operand);
      case "binary":
        return combinatorOps.has(cond.op) && carries(cond.left) && carries(cond.right);
      default:
        return false;
    }
  };

  const judgementFns = new Set<Ident>();
  for (let changed = true; changed;) {
    changed = false;
    for (const f of m.fns) {
      if (judgementFns.has(f.name)) continue;
      if (mentionsBoolOrResult(f.returns) || containsJudgement(f.body) || callsOf(f.body).some((c) => judgementFns.has(c))) {
        judgementFns.add(f.name);
        changed = true;
      }
    }
  }

  const problems: HiddenJudgement[] = [];
  const exceptions: ExceptionRecord[] = [];
  for (const f of m.fns) {
    const own: string[] = [];
    if (judgementFns.has(f.name)) {
      own.push(...uncoveredIn(f.body, carries));
      if (mentionsBoolOrResult(f.returns) && !hasConstraint(f.body) && !callsOf(f.body).some((c) => holders.has(c) && fns.has(c))) {
        own.push("真偽か失敗を返す関数が、制約を含まず、制約を持つ関数も呼んでいません");
      }
    }
    const unique = [...new Set(own)];
    if (f.exception !== undefined) {
      exceptions.push({ fn: f.name, reason: f.exception.reason });
      if (unique.length === 0) problems.push({ fn: f.name, message: "例外が宣言されていますが、制約の外に判断がありません。例外を外してください" });
      continue;
    }
    for (const message of unique) problems.push({ fn: f.name, message });
  }
  return { problems, exceptions };
};
