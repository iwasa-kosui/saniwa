// rustfmt (max_width = 120、use_small_heuristics = "Max") と同じ形に、Rust の式を並べる。
// 1行に収まれば1行にし、収まらなければ構文ごとに決まった位置で折り返す。

export type Node =
  | { readonly kind: "text"; readonly text: string }
  // 直前の行に注釈を付ける式
  | { readonly kind: "noted"; readonly notes: readonly string[]; readonly node: Node }
  | { readonly kind: "call"; readonly callee: string; readonly args: readonly Node[] }
  | { readonly kind: "group"; readonly open: "[" | "("; readonly items: readonly Node[] }
  | { readonly kind: "struct"; readonly name: string; readonly fields: readonly StructField[]; readonly base?: Node }
  | { readonly kind: "chain"; readonly root: Node; readonly links: readonly Link[] }
  | { readonly kind: "index"; readonly target: Node; readonly key: Node }
  | { readonly kind: "prefix"; readonly symbol: "&" | "!" | "*" | "&*"; readonly operand: Node }
  | { readonly kind: "infix"; readonly symbol: string; readonly operands: readonly Node[] }
  | { readonly kind: "paren"; readonly inner: Node }
  | { readonly kind: "closure"; readonly params: readonly string[]; readonly body: Block }
  | { readonly kind: "if"; readonly cond: Node; readonly whenTrue: Block; readonly whenFalse: Block }
  | { readonly kind: "match"; readonly scrutinee: Node; readonly arms: readonly Arm[] }
  | { readonly kind: "block"; readonly block: Block };

export type StructField = { readonly name: string; readonly value: Node };
export type Link = { readonly name: string; readonly args?: readonly Node[] };
export type Arm = { readonly pattern: string; readonly body: Block };
export type Statement =
  | { readonly kind: "let"; readonly notes: readonly string[]; readonly name: string; readonly value: Node }
  // if cond { return value; }
  | { readonly kind: "guard"; readonly notes: readonly string[]; readonly cond: Node; readonly value: Node };
export type Block = { readonly statements: readonly Statement[]; readonly value: Node };

const maxWidth = 120;
const step = 4;

const isWide = (code: number): boolean =>
  (code >= 0x1100 && code <= 0x115f) ||
  (code >= 0x2e80 && code <= 0xa4cf) ||
  (code >= 0xac00 && code <= 0xd7a3) ||
  (code >= 0xf900 && code <= 0xfaff) ||
  (code >= 0xfe30 && code <= 0xfe6f) ||
  (code >= 0xff00 && code <= 0xff60) ||
  (code >= 0xffe0 && code <= 0xffe6);

const width = (s: string): number => [...s].reduce((n, c) => n + (isWide(c.codePointAt(0) ?? 0) ? 2 : 1), 0);
const pad = (indent: number): string => " ".repeat(indent);
const newline = (indent: number): string => `\n${pad(indent)}`;
const firstLine = (s: string): string => s.split("\n", 1)[0] ?? "";
const lineCount = (s: string): number => s.split("\n").length;
const isMultiline = (s: string): boolean => s.includes("\n");

const allFlat = (nodes: readonly Node[]): readonly string[] | undefined => {
  const out: string[] = [];
  for (const n of nodes) {
    const f = flat(n);
    if (f === undefined) return undefined;
    out.push(f);
  }
  return out;
};

const flatBlock = (b: Block): string | undefined => (b.statements.length > 0 ? undefined : flat(b.value));

const flatLink = (l: Link): string | undefined => {
  if (l.args === undefined) return `.${l.name}`;
  const args = allFlat(l.args);
  return args === undefined ? undefined : `.${l.name}(${args.join(", ")})`;
};

const closureHead = (params: readonly string[]): string => `|${params.join(", ")}|`;
const closers = { "[": "]", "(": ")" } as const;
const fieldText = (f: StructField, value: string): string => (value === f.name ? f.name : `${f.name}: ${value}`);

// 1行での書き方。注釈や文を含むものと、必ず複数行にする match は undefined
const flat = (n: Node): string | undefined => {
  switch (n.kind) {
    case "text":
      return n.text;
    case "noted":
    case "match":
    case "block":
      return undefined;
    case "call": {
      const args = allFlat(n.args);
      return args === undefined ? undefined : `${n.callee}(${args.join(", ")})`;
    }
    case "group": {
      const items = allFlat(n.items);
      return items === undefined ? undefined : `${n.open}${items.join(", ")}${closers[n.open]}`;
    }
    case "struct": {
      const values = allFlat(n.fields.map((f) => f.value));
      const base = n.base === undefined ? undefined : flat(n.base);
      if (values === undefined || (n.base !== undefined && base === undefined)) return undefined;
      const fields = n.fields.map((f, i) => fieldText(f, values[i] ?? ""));
      const all = base === undefined ? fields : [...fields, `..${base}`];
      return all.length === 0 ? `${n.name} {}` : `${n.name} { ${all.join(", ")} }`;
    }
    case "chain": {
      const parts = [flat(n.root), ...n.links.map(flatLink)];
      return parts.includes(undefined) ? undefined : parts.join("");
    }
    case "index": {
      const [target, key] = [flat(n.target), flat(n.key)];
      return target === undefined || key === undefined ? undefined : `${target}[${key}]`;
    }
    case "prefix": {
      const operand = flat(n.operand);
      return operand === undefined ? undefined : `${n.symbol}${operand}`;
    }
    case "infix":
      return allFlat(n.operands)?.join(` ${n.symbol} `);
    case "paren": {
      const inner = flat(n.inner);
      return inner === undefined ? undefined : `(${inner})`;
    }
    case "closure": {
      const body = flatBlock(n.body);
      return body === undefined ? undefined : `${closureHead(n.params)} ${body}`;
    }
    case "if": {
      const [cond, yes, no] = [flat(n.cond), flatBlock(n.whenTrue), flatBlock(n.whenFalse)];
      if (cond === undefined || yes === undefined || no === undefined || n.whenFalse.value.kind === "if") return undefined;
      return `if ${cond} { ${yes} } else { ${no} }`;
    }
  }
};

const notesAt = (notes: readonly string[], indent: number): string => notes.map((x) => `// ${x}${newline(indent)}`).join("");

const withNotes = (n: Node, indent: number, tail: number): string =>
  n.kind === "noted" ? `${notesAt(n.notes, indent)}${withNotes(n.node, indent, tail)}` : write(n, indent, indent, tail);

const hasNotes = (n: Node): boolean => n.kind === "noted";

// 先頭の行が残りの幅に収まるか。1行だけなら、後に続く文字の幅も数える
const fitsAt = (s: string, column: number, tail: number): boolean =>
  column + width(firstLine(s)) + (isMultiline(s) ? 0 : tail) <= maxWidth;

const extendable = (n: Node): boolean => {
  switch (n.kind) {
    case "call":
    case "closure":
    case "group":
    case "struct":
    case "block":
      return true;
    case "chain":
      return n.links.at(-1)?.args !== undefined;
    case "prefix":
    case "index":
      return extendable(n.kind === "prefix" ? n.operand : n.target);
    default:
      return false;
  }
};

// 複数行になっても、波括弧で囲まずに |引数| の後ろに書ける式
const startsInClosure = (n: Node): boolean => n.kind === "match" || n.kind === "struct" || (n.kind === "prefix" && startsInClosure(n.operand));

// 引数が1つのときに、括弧と同じ行から始められる式
const overflows = (n: Node): boolean =>
  n.kind === "closure" || n.kind === "match" || n.kind === "if" || n.kind === "block" || extendable(n);

// 引数の列。head は、開き括弧までの文字列
const writeArgs = (head: string, args: readonly Node[], close: string, indent: number, column: number, tail: number): string => {
  const vertical = (): string => {
    const inner = indent + step;
    return `${head}${args.map((a) => `${newline(inner)}${withNotes(a, inner, 1)},`).join("")}${newline(indent)}${close}`;
  };
  const last = args.at(-1);
  if (last === undefined) return `${head}${close}`;
  if (args.some(hasNotes)) return vertical();
  const before = allFlat(args.slice(0, -1));
  const canOverflow = last.kind === "closure" || (args.length === 1 && overflows(last));
  if (before === undefined || !canOverflow) return vertical();
  const lead = `${head}${before.map((b) => `${b}, `).join("")}`;
  const start = column + width(lead);
  const body = write(last, indent, start, tail + close.length);
  if (!fitsAt(body, start, tail + close.length)) return vertical();
  const lineOnly = args.length === 1 ? flat(last) : undefined;
  // rustfmt の折り返しに合わせる
  const breaksOnlyArguments = lineCount(body) === 2 || (last.kind === "chain" && isMultiline(body) && firstLine(body).endsWith("("));
  if (lineOnly !== undefined && breaksOnlyArguments && indent + step + width(lineOnly) + 1 <= maxWidth) return vertical();
  if (last.kind === "chain" && !chainOnOneLine(last, body)) return vertical();
  return `${lead}${body}${close}`;
};

const chainOnOneLine = (n: Node & { readonly kind: "chain" }, written: string): boolean => {
  const lead = flat({ ...n, links: n.links.slice(0, -1) });
  return lead !== undefined && written.startsWith(lead) && !written.slice(lead.length).startsWith("\n");
};

const writeLink = (l: Link, indent: number, column: number, tail: number): string =>
  l.args === undefined ? `.${l.name}` : flatOr({ kind: "call", callee: `.${l.name}`, args: l.args }, indent, column, tail);

const writeChain = (n: Node & { readonly kind: "chain" }, indent: number, column: number, tail: number): string => {
  let head = write(n.root, indent, column, 0);
  let rest = [...n.links];
  // 行の先頭にある短い根は、次の要素と同じ行に置く
  while (rest.length > 0 && width(head) <= step - (column - indent) && !isMultiline(head)) {
    const [first, ...others] = rest;
    if (first === undefined) break;
    head += writeLink(first, indent, column + width(head), others.length === 0 ? tail : 0);
    rest = others;
  }
  const last = rest.at(-1);
  if (last === undefined) return head;
  // 波括弧で終わる根に続く要素は、字下げしない
  const inner = n.root.kind === "block" ? indent : indent + step;
  const between = rest.slice(0, -1);
  const vertical = (lastText: string): string =>
    [head, ...between.map((l) => writeLink(l, inner, inner, 0)), lastText].join(newline(inner));
  const below = writeLink(last, inner, inner, tail);
  const lead = between.map(flatLink);
  if (isMultiline(head) || lead.includes(undefined)) return vertical(below);
  const start = column + width(head) + width(lead.join(""));
  const beside = writeLink(last, indent, start, tail);
  const besideFits = fitsAt(beside, start, tail);
  if (besideFits && (lineCount(beside) >= 5 || lineCount(below) >= lineCount(beside))) return `${head}${lead.join("")}${beside}`;
  return vertical(below);
};

const writeInfix = (n: Node & { readonly kind: "infix" }, indent: number, column: number, tail: number): string => {
  const inner = indent + step;
  return n.operands
    .map((x, i) => {
      if (i === 0) return write(x, indent, column, 0);
      const notes = x.kind === "noted" ? notesAt(x.notes, inner) : "";
      const operand = x.kind === "noted" ? x.node : x;
      const lead = `${n.symbol} `;
      return `${notes}${lead}${write(operand, inner, inner + lead.length, i === n.operands.length - 1 ? tail : 0)}`;
    })
    .join(newline(inner));
};

// `name = 値` のように、値を次の行に送れる位置の書き方
const writeAssigned = (n: Node, indent: number, column: number, tail: number): string => {
  const here = write(n, indent, column + 1, tail);
  if (!isMultiline(here) && fitsAt(here, column + 1, tail)) return ` ${here}`;
  const inner = indent + step;
  const below = write(n, inner, inner, tail);
  const belowFits = fitsAt(below, inner, tail);
  const prefersBelow =
    belowFits && (!isMultiline(below) || !fitsAt(here, column + 1, tail) || lineCount(here) > lineCount(below) + 1);
  return prefersBelow ? `${newline(inner)}${below}` : ` ${here}`;
};

const writeField = (name: string, value: Node, indent: number): string => {
  if (flat(value) === name) return name;
  const column = indent + width(name) + 2;
  const here = write(value, indent, column, 1);
  return value.kind === "text" || fitsAt(here, column, 1) ? `${name}: ${here}` : `${name}:${newline(indent + step)}${write(value, indent + step, indent + step, 1)}`;
};

const writeBody = (b: Block, indent: number): string => `{${newline(indent + step)}${writeBlock(b, indent + step)}${newline(indent)}}`;

const writeCondition = (keyword: string, cond: Node, indent: number, column: number): string => {
  const start = column + keyword.length + 1;
  const line = flat(cond);
  const splits = cond.kind === "infix" || keyword === "match";
  const text = write(cond, indent, start, splits && (line === undefined || start + width(line) + 2 > maxWidth) ? 0 : 2);
  const ownLine = isMultiline(text) ? cond.kind === "infix" : start + width(text) + 2 > maxWidth;
  return `${keyword} ${text}${ownLine ? newline(indent) : " "}`;
};

const writeIf = (n: Node & { readonly kind: "if" }, indent: number, column: number): string => {
  const next = n.whenFalse;
  const otherwise = next.statements.length === 0 && next.value.kind === "if" ? writeIf(next.value, indent, indent + 7) : writeBody(next, indent);
  return `${writeCondition("if", n.cond, indent, column)}${writeBody(n.whenTrue, indent)} else ${otherwise}`;
};

const writeArm = (a: Arm, indent: number): string => {
  const head = `${a.pattern} => `;
  const { statements, value } = a.body;
  if (statements.length > 0 || hasNotes(value) || value.kind === "if") {
    const single = statements.length === 0 && value.kind === "if" ? flat(value) : undefined;
    if (single === undefined || indent + width(head) + width(single) + 1 > maxWidth) return `${head}${writeBody(a.body, indent)}`;
    return `${head}${single},`;
  }
  const column = indent + width(head);
  const here = write(value, indent, column, 1);
  if (!isMultiline(here) && fitsAt(here, column, 1)) return `${head}${here},`;
  if (value.kind === "match") return `${head}${here},`;
  const inner = indent + step;
  const below = write(value, inner, inner, 0);
  const belowIsLine = !isMultiline(below) && fitsAt(below, inner, 0);
  return !belowIsLine && extendable(value) && fitsAt(here, column, 1) ? `${head}${here},` : `${head}${writeBody(a.body, indent)}`;
};

const flatOr = (n: Node, indent: number, column: number, tail: number): string => {
  const f = flat(n);
  return f !== undefined && column + width(f) + tail <= maxWidth ? f : writeBroken(n, indent, column, tail);
};

// indent は行の字下げ、column は書き始める桁、tail は同じ行の後ろに続く文字の幅
const write = flatOr;

const writeBroken = (n: Node, indent: number, column: number, tail: number): string => {
  switch (n.kind) {
    case "text":
      return n.text;
    case "noted":
      return writeBody({ statements: [], value: n }, indent);
    case "call":
      return writeArgs(`${n.callee}(`, n.args, ")", indent, column, tail);
    case "group":
      return writeArgs(n.open, n.items, closers[n.open], indent, column, tail);
    case "struct": {
      const inner = indent + step;
      const fields = n.fields.map((f) => {
        const notes = f.value.kind === "noted" ? notesAt(f.value.notes, inner) : "";
        const value = f.value.kind === "noted" ? f.value.node : f.value;
        return `${newline(inner)}${notes}${writeField(f.name, value, inner)},`;
      });
      const base = n.base === undefined ? "" : `${newline(inner)}..${write(n.base, inner, inner + 2, 0)}`;
      return `${n.name} {${fields.join("")}${base}${newline(indent)}}`;
    }
    case "chain":
      return writeChain(n, indent, column, tail);
    case "index": {
      const target = write(n.target, indent, column, 0);
      return `${target}[${write(n.key, indent, column + width(target) + 1, tail + 1)}]`;
    }
    case "prefix":
      return `${n.symbol}${write(n.operand, indent, column + n.symbol.length, tail)}`;
    case "infix":
      return writeInfix(n, indent, column, tail);
    case "paren":
      return `(${write(n.inner, indent, column + 1, tail + 1)})`;
    case "closure": {
      const head = closureHead(n.params);
      const { statements, value } = n.body;
      const start = column + width(head) + 1;
      if (statements.length === 0 && !hasNotes(value) && startsInClosure(value)) {
        const body = write(value, indent, start, tail);
        if (fitsAt(body, start, tail)) return `${head} ${body}`;
      }
      return `${head} ${writeBody(n.body, indent)}`;
    }
    case "if":
      return writeIf(n, indent, column);
    case "match": {
      const inner = indent + step;
      const arms = n.arms.map((a) => `${newline(inner)}${writeArm(a, inner)}`).join("");
      return `${writeCondition("match", n.scrutinee, indent, column)}{${arms}${newline(indent)}}`;
    }
    case "block":
      return writeBody(n.block, indent);
  }
};

const writeStatement = (s: Statement, indent: number): string => {
  const notes = notesAt(s.notes, indent);
  if (s.kind === "guard") {
    const inner = indent + step;
    return `${notes}${writeCondition("if", s.cond, indent, indent)}{${newline(inner)}return ${write(s.value, inner, inner + 7, 2)};${newline(indent)}}`;
  }
  const head = `let ${s.name} =`;
  return `${notes}${head}${writeAssigned(s.value, indent, indent + width(head), 1)};`;
};

const writeBlock = (b: Block, indent: number): string =>
  [...b.statements.map((s) => writeStatement(s, indent)), withNotes(b.value, indent, 0)].join(newline(indent));

const text = (s: string): Node => ({ kind: "text", text: s });

// 注釈を外側に移し、中の式だけに f を適用する
const inside = (n: Node, f: (n: Node) => Node): Node => (n.kind === "noted" ? { ...n, node: inside(n.node, f) } : f(n));

const paren = (n: Node): Node => inside(n, (inner) => ({ kind: "paren", inner }));

const isPostfixSafe = (n: Node): boolean => ["text", "call", "group", "chain", "index", "paren"].includes(n.kind);

export const Layout = {
  text,
  paren,
  inside,

  noted: (notes: readonly string[], node: Node): Node =>
    notes.length === 0 ? node : node.kind === "noted" ? { ...node, notes: [...notes, ...node.notes] } : { kind: "noted", notes, node },

  prefix: (symbol: "&" | "!" | "*" | "&*", operand: Node): Node =>
    inside(operand, (n) => ({ kind: "prefix", symbol, operand: isPostfixSafe(n) || n.kind === "prefix" || n.kind === "struct" ? n : paren(n) })),

  // 先頭の項の注釈は、式全体の前に置く
  infix: (symbol: string, ...operands: readonly Node[]): Node => {
    const [first, ...rest] = operands;
    const bare: Node = { kind: "infix", symbol, operands: first?.kind === "noted" ? [first.node, ...rest] : operands };
    return first?.kind === "noted" ? { ...first, node: bare } : bare;
  },

  link: (target: Node, link: Link): Node =>
    target.kind === "chain"
      ? { ...target, links: [...target.links, link] }
      : { kind: "chain", root: isPostfixSafe(target) ? target : target.kind === "noted" ? { kind: "block", block: { statements: [], value: target } } : paren(target), links: [link] },

  write,
  writeAssigned,
  writeBlock,
  width,
  maxWidth,
  step,
};
