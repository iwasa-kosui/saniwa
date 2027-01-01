import type { ContractClauseId, Ident, IdValue, RequirementId, RuntimeKey, TypeName, VariantName, VectorFile } from "./name.ts";
import type {
  ConstraintMeta,
  DecisionDef,
  DocumentDef,
  JudgementException,
  NotAppliedDef,
  RequirementDef,
  UnaddressedDef,
} from "./provenance.ts";

export type Ty =
  | { readonly kind: "bool" }
  | { readonly kind: "int" }
  | { readonly kind: "named"; readonly name: TypeName }
  | { readonly kind: "set"; readonly elem: Ty }
  | { readonly kind: "list"; readonly elem: Ty }
  | { readonly kind: "map"; readonly key: Ty; readonly value: Ty }
  | { readonly kind: "option"; readonly inner: Ty }
  | { readonly kind: "result"; readonly ok: Ty; readonly err: Ty };

export type Charset = "ascii" | "base64url" | "unreserved" | "text" | "multilineText";
export type Format = "birthdate" | "e164";

export type FieldDecl = { readonly name: Ident; readonly ty: Ty };
export type VariantDecl = { readonly name: VariantName; readonly payload?: Ty };

export type TypeDecl =
  | { readonly kind: "id"; readonly name: TypeName }
  | { readonly kind: "enum"; readonly name: TypeName; readonly members: readonly VariantName[]; readonly failureReason?: true }
  | { readonly kind: "record"; readonly name: TypeName; readonly fields: readonly FieldDecl[] }
  | {
      readonly kind: "sum";
      readonly name: TypeName;
      readonly variants: readonly VariantDecl[];
      readonly failures?: readonly VariantName[];
      readonly failureReason?: true;
    }
  | {
      readonly kind: "string";
      readonly name: TypeName;
      // 秘密。実装では、比較にかかる時間から値を推測されないように比較し、ログや例外に値を出さない
      readonly secret?: true;
      readonly charset: Charset;
      readonly minLength?: number;
      readonly maxLength?: number;
      readonly notBlank?: true;
      readonly format?: Format;
      readonly constraint?: ConstraintMeta;
    }
  | { readonly kind: "bytes"; readonly name: TypeName; readonly length?: number; readonly constraint?: ConstraintMeta }
  | { readonly kind: "uri"; readonly name: TypeName; readonly schemes?: readonly string[]; readonly constraint?: ConstraintMeta }
  | {
      readonly kind: "duration";
      readonly name: TypeName;
      readonly unit: "seconds";
      readonly min?: number;
      readonly max?: number;
      readonly constraint?: ConstraintMeta;
    };

export type BinaryOp = "and" | "or" | "implies" | "eq" | "neq" | "lt" | "le" | "gt" | "ge" | "add" | "sub";
export type QuantifierOp = "filter" | "exists" | "forall" | "mapSet";

export type FieldInit = { readonly name: Ident; readonly value: Expr };
export type MatchBranch = {
  readonly variant: VariantName;
  readonly binder?: Ident;
  readonly body: Expr;
  readonly constraint?: ConstraintMeta;
};

export type Expr =
  | { readonly kind: "bool"; readonly value: boolean }
  | { readonly kind: "int"; readonly value: number }
  | { readonly kind: "idLit"; readonly type: TypeName; readonly value: IdValue }
  | { readonly kind: "enumLit"; readonly type: TypeName; readonly member: VariantName }
  | { readonly kind: "strLit"; readonly type: TypeName; readonly value: string }
  | { readonly kind: "durationLit"; readonly type: TypeName; readonly seconds: number }
  | { readonly kind: "durationSeconds"; readonly value: Expr }
  | { readonly kind: "ref"; readonly name: Ident }
  | { readonly kind: "field"; readonly target: Expr; readonly name: Ident }
  | { readonly kind: "record"; readonly type: TypeName; readonly fields: readonly FieldInit[] }
  | { readonly kind: "with"; readonly target: Expr; readonly updates: readonly FieldInit[] }
  | { readonly kind: "variant"; readonly type: TypeName; readonly name: VariantName; readonly payload?: Expr }
  | { readonly kind: "some"; readonly value: Expr; readonly inner: Ty }
  | { readonly kind: "none"; readonly inner: Ty }
  | { readonly kind: "ok"; readonly value: Expr; readonly okTy: Ty; readonly errTy: Ty }
  | { readonly kind: "err"; readonly value: Expr; readonly okTy: Ty; readonly errTy: Ty }
  | { readonly kind: "constraint"; readonly constraint: ConstraintMeta; readonly body: Expr }
  | { readonly kind: "not"; readonly operand: Expr }
  | { readonly kind: "binary"; readonly op: BinaryOp; readonly left: Expr; readonly right: Expr }
  | { readonly kind: "if"; readonly cond: Expr; readonly whenTrue: Expr; readonly whenFalse: Expr }
  | {
      readonly kind: "match";
      readonly scrutinee: Expr;
      readonly scrutineeTy: Ty;
      readonly branches: readonly MatchBranch[];
      readonly constraint?: ConstraintMeta;
    }
  | { readonly kind: "let"; readonly name: Ident; readonly value: Expr; readonly body: Expr }
  | { readonly kind: "call"; readonly fn: Ident; readonly args: readonly Expr[] }
  | { readonly kind: "setLit"; readonly elem: Ty; readonly items: readonly Expr[] }
  | { readonly kind: "contains"; readonly set: Expr; readonly item: Expr }
  | { readonly kind: "union"; readonly left: Expr; readonly right: Expr }
  | { readonly kind: "exclude"; readonly left: Expr; readonly right: Expr }
  | { readonly kind: "size"; readonly set: Expr }
  | {
      readonly kind: "quantify";
      readonly op: QuantifierOp;
      readonly set: Expr;
      readonly param: Ident;
      readonly body: Expr;
    }
  | {
      readonly kind: "fold";
      readonly set: Expr;
      readonly init: Expr;
      readonly acc: Ident;
      readonly param: Ident;
      readonly body: Expr;
    }
  | { readonly kind: "listLit"; readonly elem: Ty; readonly items: readonly Expr[] }
  | { readonly kind: "split"; readonly value: Expr; readonly separator: string; readonly into: TypeName }
  | { readonly kind: "join"; readonly list: Expr; readonly separator: string; readonly into: TypeName }
  | { readonly kind: "listFilter"; readonly list: Expr; readonly param: Ident; readonly body: Expr }
  | {
      readonly kind: "listFold";
      readonly list: Expr;
      readonly init: Expr;
      readonly acc: Ident;
      readonly param: Ident;
      readonly body: Expr;
    }
  | { readonly kind: "mapLit"; readonly key: Ty; readonly value: Ty; readonly entries: readonly MapEntry[] }
  | { readonly kind: "mapBy"; readonly set: Expr; readonly param: Ident; readonly body: Expr }
  | { readonly kind: "mapGet"; readonly map: Expr; readonly key: Expr }
  | { readonly kind: "mapPut"; readonly map: Expr; readonly key: Expr; readonly value: Expr }
  | { readonly kind: "mapKeys"; readonly map: Expr }
  | { readonly kind: "representatives"; readonly type: TypeName };

export type MapEntry = { readonly key: Expr; readonly value: Expr };

export type Param = { readonly name: Ident; readonly ty: Ty };

export type FnDef = {
  readonly name: Ident;
  readonly summary: string;
  readonly params: readonly Param[];
  readonly returns: Ty;
  readonly body: Expr;
  readonly exception?: JudgementException;
};

export type ExternClause = { readonly id: ContractClauseId; readonly text: string };

export type ExternContract = {
  readonly clauses: readonly ExternClause[];
  readonly vectors: VectorFile;
};

export type ExternDecl = {
  readonly name: Ident;
  readonly summary: string;
  readonly params: readonly Param[];
  readonly returns: Ty;
  readonly failure?: Ty;
  readonly runtime: RuntimeKey;
  readonly constraint: ConstraintMeta;
  readonly contract?: ExternContract;
};

export type ConstRole = "fixed" | "choice";
export type ConstDef = {
  readonly name: Ident;
  readonly ty: Ty;
  readonly value: Expr;
  readonly role: ConstRole;
  readonly constraint?: ConstraintMeta;
};
export type VarDecl = { readonly name: Ident; readonly ty: Ty };
export type InitAssign = { readonly variable: Ident; readonly value: Expr };
export type InitDef = { readonly binds: readonly Binding[]; readonly assigns: readonly InitAssign[] };

export type Binding =
  // origin が "generated" の値は、利用者の入力ではなく、実装が乱数で作る識別子
  | { readonly kind: "pick"; readonly name: Ident; readonly from: Expr; readonly origin?: "generated" }
  | { readonly kind: "let"; readonly name: Ident; readonly value: Expr };

export type ActionBranch = { readonly variant: VariantName; readonly binder?: Ident; readonly steps: readonly ActionStep[] };

export type ActionStep =
  | { readonly kind: "require"; readonly cond: Expr }
  | { readonly kind: "assign"; readonly variable: Ident; readonly value: Expr }
  | {
      readonly kind: "match";
      readonly scrutinee: Expr;
      readonly scrutineeTy: Ty;
      readonly branches: readonly ActionBranch[];
    };

export type ResponseDef =
  | { readonly kind: "respond"; readonly ty: Ty; readonly refusal: Param; readonly applied: Ident; readonly body: Expr }
  | { readonly kind: "withoutResponse"; readonly reason: string };

export type ActionDef = {
  readonly name: Ident;
  readonly summary: string;
  // 攻撃者の動作。検査だけに使い、実装には生成しない
  readonly attacker?: true;
  readonly actor?: Ident;
  readonly binds: readonly Binding[];
  readonly steps: readonly ActionStep[];
  readonly response?: ResponseDef;
};

export type ActorKind = "browser" | "client" | "attacker";

export type ActorDecl = {
  readonly name: Ident;
  readonly kind: ActorKind;
  readonly vars: readonly Ident[];
  readonly innate: readonly Ident[];
  readonly computes: readonly Ident[];
};

export type OperationDef = {
  readonly name: Ident;
  readonly request: Param;
  readonly response: Ty;
  readonly binds: readonly Binding[];
  readonly steps: readonly ActionStep[];
  readonly reply: Expr;
  readonly modelOnly?: string;
};

export type Exchange = {
  readonly operation: Ident;
  readonly request: Expr;
  readonly binder: Ident;
  readonly steps: readonly ActionStep[];
};

export type ActorActionDef = {
  readonly actor: Ident;
  readonly name: Ident;
  readonly summary: string;
  readonly binds: readonly Binding[];
  readonly steps: readonly ActionStep[];
  readonly exchange?: Exchange;
};

export type ExposeDef = {
  readonly name: Ident;
  readonly from: Ident;
  readonly to: Ident;
  readonly binds: readonly Binding[];
  readonly steps: readonly ActionStep[];
  readonly constraint: ConstraintMeta;
};

export type InvariantDef = {
  readonly name: Ident;
  readonly constraint: ConstraintMeta;
  readonly formula: Expr;
};

export type ReachEvidence = { readonly requirement: RequirementId; readonly reason: string };

export type ReachDef = {
  readonly name: Ident;
  readonly summary: string;
  readonly evidence?: readonly ReachEvidence[];
  readonly formula: Expr;
};

export type ScopeValue = { readonly name: Ident; readonly value: Expr };

export type KnownViolation = { readonly invariant: Ident; readonly reason: string };

export type ScopeDef = {
  readonly name: Ident;
  readonly summary: string;
  readonly values: readonly ScopeValue[];
  readonly actions: readonly Ident[];
  readonly invariants: readonly Ident[];
  readonly reaches: readonly Ident[];
  readonly mutants: readonly Ident[];
  readonly excluded: readonly string[];
  readonly knownViolations?: readonly KnownViolation[];
};

export type Representative = { readonly label: IdValue; readonly value: string };

export type RuleSeverity = "violation" | "warning";

export type RuleDecl = {
  readonly member: VariantName;
  readonly constraint: ConstraintMeta;
  readonly field: Ident;
  readonly severity: RuleSeverity;
  readonly gated: boolean;
};

// 配備ごとに渡す設定値が満たす条件。関数が false を返す値では、実装を起動させない
export type ConfigRule = { readonly const: Ident; readonly fn: Ident };

export type RuleSetDef = {
  readonly fn: Ident;
  readonly ids: TypeName;
  readonly findings: TypeName;
  readonly gate?: VariantName;
  readonly rules: readonly RuleDecl[];
};

export type TypeAbstraction =
  | {
      readonly kind: "representatives";
      readonly concrete: TypeName;
      readonly representatives: readonly Representative[];
      readonly excluded: readonly string[];
      readonly constraint: ConstraintMeta;
    }
  | {
      readonly kind: "integer";
      readonly concrete: TypeName;
      readonly excluded: readonly string[];
      readonly constraint: ConstraintMeta;
    };

export type FnAbstraction = {
  readonly fn: Ident;
  readonly params: readonly Param[];
  readonly returns: Ty;
  readonly body: Expr;
  readonly excluded: readonly string[];
  readonly constraint: ConstraintMeta;
};

export type Module = {
  readonly name: Ident;
  readonly documents: readonly DocumentDef[];
  readonly requirements: readonly RequirementDef[];
  readonly decisions: readonly DecisionDef[];
  readonly unaddressed: readonly UnaddressedDef[];
  readonly notApplied: readonly NotAppliedDef[];
  readonly types: readonly TypeDecl[];
  readonly externs: readonly ExternDecl[];
  readonly consts: readonly ConstDef[];
  readonly fns: readonly FnDef[];
  readonly publicFns: readonly Ident[];
  readonly ruleSets: readonly RuleSetDef[];
  readonly configRules: readonly ConfigRule[];
  readonly vars: readonly VarDecl[];
  readonly init: InitDef;
  readonly actions: readonly ActionDef[];
  readonly invariants: readonly InvariantDef[];
  readonly reaches: readonly ReachDef[];
  readonly typeAbstractions: readonly TypeAbstraction[];
  readonly fnAbstractions: readonly FnAbstraction[];
  readonly scopes: readonly ScopeDef[];
  readonly actors?: readonly ActorDecl[];
  readonly operations?: readonly OperationDef[];
  readonly actorActions?: readonly ActorActionDef[];
  readonly exposures?: readonly ExposeDef[];
};

const boolTy: Ty = { kind: "bool" };
const intTy: Ty = { kind: "int" };

export const Ty = {
  bool: boolTy,
  int: intTy,
  named: (name: TypeName): Ty => ({ kind: "named", name }),
  set: (elem: Ty): Ty => ({ kind: "set", elem }),
  list: (elem: Ty): Ty => ({ kind: "list", elem }),
  map: (key: Ty, value: Ty): Ty => ({ kind: "map", key, value }),
  option: (inner: Ty): Ty => ({ kind: "option", inner }),
  result: (ok: Ty, err: Ty): Ty => ({ kind: "result", ok, err }),
  equals: (a: Ty, b: Ty): boolean => {
    switch (a.kind) {
      case "bool":
      case "int":
        return a.kind === b.kind;
      case "named":
        return b.kind === "named" && a.name === b.name;
      case "set":
      case "list":
        return b.kind === a.kind && Ty.equals(a.elem, b.elem);
      case "map":
        return b.kind === "map" && Ty.equals(a.key, b.key) && Ty.equals(a.value, b.value);
      case "option":
        return b.kind === "option" && Ty.equals(a.inner, b.inner);
      case "result":
        return b.kind === "result" && Ty.equals(a.ok, b.ok) && Ty.equals(a.err, b.err);
    }
  },
  show: (t: Ty): string => {
    switch (t.kind) {
      case "bool":
        return "Bool";
      case "int":
        return "Int";
      case "named":
        return t.name;
      case "set":
        return `Set[${Ty.show(t.elem)}]`;
      case "list":
        return `List[${Ty.show(t.elem)}]`;
      case "map":
        return `Map[${Ty.show(t.key)}, ${Ty.show(t.value)}]`;
      case "option":
        return `Option[${Ty.show(t.inner)}]`;
      case "result":
        return `Result[${Ty.show(t.ok)}, ${Ty.show(t.err)}]`;
    }
  },
};
