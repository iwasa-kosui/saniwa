import type { Expr, FnDef, MatchBranch, Module, Ty as TyType, TypeDecl } from "../ir/ir.ts";
import type { Ident } from "../ir/name.ts";
import { children, walkExpr } from "../ir/transform.ts";

export type HiddenJudgement = { readonly fn: Ident; readonly message: string };
export type ExceptionRecord = { readonly fn: Ident; readonly reason: string };

export type JudgementReport = {
  readonly problems: readonly HiddenJudgement[];
  readonly exceptions: readonly ExceptionRecord[];
};

const atomicOps: ReadonlySet<string> = new Set(["eq", "neq", "lt", "le", "gt", "ge"]);
const combinatorOps: ReadonlySet<string> = new Set(["and", "or", "implies"]);

const isAtomicJudgement = (e: Expr): boolean => {
  switch (e.kind) {
    case "binary":
      return atomicOps.has(e.op);
    case "contains":
      return true;
    case "listFilter":
      return e.body.kind !== "constraint";
    case "quantify":
      return e.op !== "mapSet" && !(e.op === "filter" && e.body.kind === "constraint");
    default:
      return false;
  }
};

type Received = ReadonlySet<Ident>;

type Scoped = { readonly expr: Expr; readonly received: Received };

const isDerivedFrom = (e: Expr, name: Ident | undefined): boolean => {
  switch (e.kind) {
    case "ref":
      return name !== undefined && e.name === name;
    case "field":
      return isDerivedFrom(e.target, name);
    default:
      return false;
  }
};

const isReceived = (e: Expr, received: Received): boolean => {
  switch (e.kind) {
    case "ref":
      return received.has(e.name);
    case "field":
      return isReceived(e.target, received);
    default:
      return false;
  }
};

const bound = (received: Received, name: Ident, value: boolean): Received => {
  const next = new Set(received);
  if (value) next.add(name);
  else next.delete(name);
  return next;
};

const armReceived = (received: Received, b: MatchBranch): Received =>
  b.binder === undefined ? received : bound(received, b.binder, true);

const scopedChildren = (e: Expr, received: Received): readonly Scoped[] => {
  const here = (expr: Expr): Scoped => ({ expr, received });
  switch (e.kind) {
    case "let":
      return [here(e.value), { expr: e.body, received: bound(received, e.name, isReceived(e.value, received)) }];
    case "match":
      return [here(e.scrutinee), ...e.branches.map((b): Scoped => ({ expr: b.body, received: armReceived(received, b) }))];
    case "quantify":
    case "mapBy":
      return [here(e.set), { expr: e.body, received: bound(received, e.param, false) }];
    case "fold":
      return [here(e.set), here(e.init), { expr: e.body, received: bound(bound(received, e.acc, false), e.param, false) }];
    case "listFold":
      return [here(e.list), here(e.init), { expr: e.body, received: bound(bound(received, e.acc, false), e.param, false) }];
    case "listFilter":
      return [here(e.list), { expr: e.body, received: bound(received, e.param, false) }];
    default:
      return children(e).map(here);
  }
};

const walkScoped = (e: Expr, received: Received, visit: (e: Expr, received: Received) => void): void => {
  visit(e, received);
  for (const c of scopedChildren(e, received)) walkScoped(c.expr, c.received, visit);
};

const hasConstraint = (e: Expr): boolean => {
  let found = false;
  walkExpr(e, (x) => {
    if (x.kind === "constraint") found = true;
    if (x.kind === "match" && (x.constraint !== undefined || x.branches.some((b) => b.constraint !== undefined))) found = true;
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

type ArmClass = "extract" | "neutral" | "propagate" | "substantive";

const isExtraction = (e: Expr, binder: Ident | undefined): boolean => {
  switch (e.kind) {
    case "some":
    case "ok":
      return isExtraction(e.value, binder);
    default:
      return isDerivedFrom(e, binder);
  }
};

const isNeutral = (e: Expr): boolean => {
  switch (e.kind) {
    case "none":
      return true;
    case "setLit":
    case "listLit":
      return e.items.length === 0;
    case "mapLit":
      return e.entries.length === 0;
    default:
      return false;
  }
};

const classOf = (b: MatchBranch): ArmClass => {
  if (b.body.kind === "err" && isDerivedFrom(b.body.value, b.binder)) return "propagate";
  if (isNeutral(b.body)) return "neutral";
  if (isExtraction(b.body, b.binder)) return "extract";
  return "substantive";
};

export const isSelection = (e: Expr): boolean => {
  if (e.kind !== "match") return false;
  const classes = e.branches.map(classOf);
  const substantive = classes.filter((c) => c === "substantive").length;
  if (substantive === 0) return false;
  return !(substantive === 1 && classes.every((c) => c === "substantive" || c === "propagate"));
};

const mentionsJudgementTy = (t: TyType, decls: ReadonlyMap<string, TypeDecl>): boolean => {
  switch (t.kind) {
    case "bool":
    case "result":
      return true;
    case "int":
      return false;
    case "named": {
      const d = decls.get(t.name);
      if (d?.kind === "enum") return d.failureReason === true;
      if (d?.kind === "sum") return d.failureReason === true || (d.failures ?? []).length > 0;
      return false;
    }
    case "set":
    case "list":
      return mentionsJudgementTy(t.elem, decls);
    case "map":
      return mentionsJudgementTy(t.key, decls) || mentionsJudgementTy(t.value, decls);
    case "option":
      return mentionsJudgementTy(t.inner, decls);
  }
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

type Walk = { readonly covered: boolean; readonly decided: boolean; readonly received: Received };

export const analyzeJudgement = (m: Module): JudgementReport => {
  const fns = new Map<Ident, FnDef>(m.fns.map((f): [Ident, FnDef] => [f.name, f]));
  const decls = new Map<string, TypeDecl>(m.types.map((t): [string, TypeDecl] => [t.name, t]));
  const paramsOf = (f: FnDef): Received => new Set(f.params.map((p) => p.name));

  const createsFailure = (e: Expr, received: Received): boolean => {
    switch (e.kind) {
      case "err":
        return !isReceived(e.value, received);
      case "enumLit": {
        const d = decls.get(e.type);
        return d?.kind === "enum" && d.failureReason === true;
      }
      case "variant": {
        const d = decls.get(e.type);
        return (
          d?.kind === "sum" &&
          (d.failureReason === true || (d.failures ?? []).some((v) => v === e.name)) &&
          (e.payload === undefined || !isReceived(e.payload, received))
        );
      }
      case "some": {
        if (isReceived(e.value, received) || e.inner.kind !== "named") return false;
        const d = decls.get(e.inner.name);
        return (d?.kind === "enum" || d?.kind === "sum") && d.failureReason === true;
      }
      default:
        return false;
    }
  };

  const containsJudgement = (f: FnDef): boolean => {
    let found = false;
    walkScoped(f.body, paramsOf(f), (x, received) => {
      if (x.kind === "if" || x.kind === "constraint" || isAtomicJudgement(x) || createsFailure(x, received) || isSelection(x)) found = true;
    });
    return found;
  };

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

  const carriesOrConstant = (cond: Expr): boolean => cond.kind === "bool" || carries(cond);

  const carries = (cond: Expr): boolean => {
    switch (cond.kind) {
      case "constraint":
        return true;
      case "call":
        return holders.has(cond.fn);
      case "not":
        return carries(cond.operand);
      case "binary":
        return (
          combinatorOps.has(cond.op) &&
          carriesOrConstant(cond.left) &&
          carriesOrConstant(cond.right) &&
          (carries(cond.left) || carries(cond.right))
        );
      default:
        return false;
    }
  };

  const decides = (e: Expr): boolean => {
    switch (e.kind) {
      case "let":
        return decides(e.body);
      case "constraint":
        return true;
      case "if":
        return carries(e.cond);
      case "match":
        return isSelection(e);
      case "call":
        return holders.has(e.fn);
      case "not":
        return decides(e.operand);
      case "binary":
        return combinatorOps.has(e.op) && decides(e.left) && decides(e.right);
      default:
        return false;
    }
  };

  const selectionJustified = (e: Expr): boolean =>
    e.kind === "match" &&
    (e.constraint !== undefined ||
      e.branches.every((b) => classOf(b) !== "substantive" || b.constraint !== undefined || decides(b.body)));

  const uncoveredIn = (f: FnDef): readonly string[] => {
    const found: string[] = [];
    const go = (e: Expr, w: Walk): void => {
      switch (e.kind) {
        case "constraint":
          go(e.body, { ...w, covered: true, decided: true });
          return;
        case "if": {
          const decided = w.covered || carries(e.cond);
          if (!decided) found.push("if の条件が制約を含まず、制約を呼んでもいません");
          go(e.cond, w);
          go(e.whenTrue, { ...w, decided });
          go(e.whenFalse, { ...w, decided });
          return;
        }
        case "match": {
          if (isSelection(e) && !w.covered && !selectionJustified(e)) {
            found.push("値の種類で結果を選ぶ match が、match 全体にも、制約で決まらない腕にも根拠を持っていません");
          }
          go(e.scrutinee, w);
          for (const b of e.branches) {
            go(b.body, {
              covered: w.covered,
              decided: w.covered || e.constraint !== undefined || b.constraint !== undefined,
              received: armReceived(w.received, b),
            });
          }
          return;
        }
        default:
          if (createsFailure(e, w.received) && !w.covered && !w.decided) {
            found.push("失敗の作成が、その失敗を直接決める条件か分岐に根拠を持っていません");
          } else if (isAtomicJudgement(e) && !w.covered) {
            found.push(`${describe(e)} が制約の外にあります`);
          }
          for (const c of scopedChildren(e, w.received)) go(c.expr, { ...w, received: c.received });
      }
    };
    go(f.body, { covered: false, decided: false, received: paramsOf(f) });
    return found;
  };

  const judgementFns = new Set<Ident>();
  for (let changed = true; changed;) {
    changed = false;
    for (const f of m.fns) {
      if (judgementFns.has(f.name)) continue;
      if (
        mentionsJudgementTy(f.returns, decls) ||
        containsJudgement(f) ||
        callsOf(f.body).some((c) => judgementFns.has(c))
      ) {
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
      own.push(...uncoveredIn(f));
      if (mentionsJudgementTy(f.returns, decls) && !hasConstraint(f.body) && !callsOf(f.body).some((c) => holders.has(c) && fns.has(c))) {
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
