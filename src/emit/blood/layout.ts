
export type Node =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "noted"; readonly notes: readonly string[]; readonly node: Node }
  | { readonly kind: "call"; readonly callee: string; readonly args: readonly Node[] }
  | { readonly kind: "member"; readonly target: Node; readonly name: string; readonly args?: readonly Node[] }
  | { readonly kind: "array"; readonly items: readonly Node[] }
  | { readonly kind: "tuple"; readonly items: readonly Node[] }
  | { readonly kind: "struct"; readonly name: string; readonly fields: readonly StructField[] }
  | { readonly kind: "not"; readonly operand: Node }
  | { readonly kind: "infix"; readonly symbol: string; readonly operands: readonly Node[] }
  | { readonly kind: "is"; readonly target: Node; readonly pattern: string }
  | { readonly kind: "paren"; readonly inner: Node }
  | { readonly kind: "closure"; readonly params: readonly string[]; readonly body: Block }
  | { readonly kind: "if"; readonly cond: Node; readonly whenTrue: Block; readonly whenFalse: Block }
  | { readonly kind: "match"; readonly scrutinee: Node; readonly arms: readonly Arm[] }
  | { readonly kind: "block"; readonly block: Block };

export type StructField = { readonly name: string; readonly value: Node };
export type Arm = { readonly pattern: string; readonly body: Block };
export type Statement =
  | { readonly kind: "let"; readonly notes: readonly string[]; readonly name: string; readonly value: Node }
  | { readonly kind: "guard"; readonly notes: readonly string[]; readonly cond: Node; readonly value: Node };
export type Block = { readonly statements: readonly Statement[]; readonly value: Node };

export type Size = { readonly lets: number; readonly operators: number; readonly elseIfs: number };
export type Depth = { readonly nesting: number; readonly chain: number };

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
const newline = (indent: number): string => `\n${" ".repeat(indent)}`;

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
const fieldText = (f: StructField, value: string): string => (value === f.name ? f.name : `${f.name}: ${value}`);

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
    case "member": {
      const target = flat(n.target);
      const args = n.args === undefined ? undefined : allFlat(n.args);
      if (target === undefined || (n.args !== undefined && args === undefined)) return undefined;
      return `${target}.${n.name}${args === undefined ? "" : `(${args.join(", ")})`}`;
    }
    case "array": {
      const items = allFlat(n.items);
      return items === undefined ? undefined : `[${items.join(", ")}]`;
    }
    case "tuple": {
      const items = allFlat(n.items);
      return items === undefined ? undefined : `(${items.join(", ")})`;
    }
    case "struct": {
      const values = allFlat(n.fields.map((f) => f.value));
      if (values === undefined) return undefined;
      return values.length === 0 ? `${n.name} {}` : `${n.name} { ${n.fields.map((f, i) => fieldText(f, values[i] ?? "")).join(", ")} }`;
    }
    case "not": {
      const operand = flat(n.operand);
      return operand === undefined ? undefined : `!${operand}`;
    }
    case "infix":
      return allFlat(n.operands)?.join(` ${n.symbol} `);
    case "is": {
      const target = flat(n.target);
      return target === undefined ? undefined : `${target} is ${n.pattern}`;
    }
    case "paren": {
      const inner = flat(n.inner);
      return inner === undefined ? undefined : `(${inner})`;
    }
    case "closure": {
      const body = flatBlock(n.body);
      return body === undefined ? undefined : `{ ${n.params.join(", ")} => ${body} }`;
    }
    case "if": {
      const [cond, yes, no] = [flat(n.cond), flatBlock(n.whenTrue), flatBlock(n.whenFalse)];
      if (cond === undefined || yes === undefined || no === undefined || n.whenFalse.value.kind === "if") return undefined;
      return `if ${header(n.cond, cond)} { ${yes} } else { ${no} }`;
    }
  }
};

const needsParen = (n: Node): boolean => n.kind === "struct" || n.kind === "if" || n.kind === "match";
const header = (n: Node, written: string): string => (needsParen(n) ? `(${written})` : written);

const notesAt = (notes: readonly string[], indent: number): string => notes.map((x) => `// ${x}${newline(indent)}`).join("");

const withNotes = (n: Node, indent: number, column: number, tail: number): string =>
  n.kind === "noted" ? `${notesAt(n.notes, indent)}${withNotes(n.node, indent, indent, tail)}` : write(n, indent, column, tail);

const write = (n: Node, indent: number, column: number, tail: number): string => {
  const f = flat(n);
  return f !== undefined && column + width(f) + tail <= maxWidth ? f : writeBroken(n, indent, column, tail);
};

const writeList = (open: string, items: readonly Node[], close: string, indent: number): string => {
  const inner = indent + step;
  return items.length === 0 ? `${open}${close}` : `${open}${items.map((a) => `${newline(inner)}${withNotes(a, inner, inner, 1)},`).join("")}${newline(indent)}${close}`;
};

const writeArgs = (head: string, args: readonly Node[], indent: number, column: number, tail: number): string => {
  const last = args.at(-1);
  const before = allFlat(args.slice(0, -1));
  if (last !== undefined && before !== undefined && (last.kind === "closure" || last.kind === "struct" || last.kind === "array")) {
    const lead = `${head}(${before.map((b) => `${b}, `).join("")}`;
    if (column + width(lead) + 1 <= maxWidth) return `${lead}${write(last, indent, column + width(lead), tail + 1)})`;
  }
  return writeList(`${head}(`, args, ")", indent);
};

const writeInfix = (n: Node & { readonly kind: "infix" }, indent: number, column: number, tail: number): string => {
  const inner = indent + step;
  return n.operands
    .map((x, i) => {
      const last = i === n.operands.length - 1;
      const symbol = last ? "" : ` ${n.symbol}`;
      const after = last ? tail : symbol.length;
      return `${i === 0 ? write(x, indent, column, after) : withNotes(x, inner, inner, after)}${symbol}`;
    })
    .join(newline(inner));
};

const writeBody = (b: Block, indent: number): string => `{${newline(indent + step)}${writeBlock(b, indent + step)}${newline(indent)}}`;

const writeHeader = (cond: Node, indent: number, column: number): string =>
  header(cond, write(cond, indent + step, column, 2));

const elseIfOf = (b: Block): (Node & { readonly kind: "if" }) | undefined =>
  b.statements.length === 0 && b.value.kind === "if" ? b.value : undefined;

const writeIf = (n: Node & { readonly kind: "if" }, indent: number, column: number): string => {
  const next = elseIfOf(n.whenFalse);
  const otherwise = next === undefined ? writeBody(n.whenFalse, indent) : writeIf(next, indent, indent + 7);
  return `if ${writeHeader(n.cond, indent, column + 3)} ${writeBody(n.whenTrue, indent)} else ${otherwise}`;
};

const writeArm = (a: Arm, indent: number): string => {
  const head = `${a.pattern} => `;
  const { statements, value } = a.body;
  if (statements.length > 0 || value.kind === "noted" || value.kind === "block") return `${head}${writeBody(a.body, indent)}`;
  return `${head}${write(value, indent, indent + width(head), 1)},`;
};

const writeBroken = (n: Node, indent: number, column: number, tail: number): string => {
  switch (n.kind) {
    case "text":
      return n.text;
    case "noted":
      return `(${writeBody({ statements: [], value: n }, indent)})`;
    case "block":
      return `(${writeBody(n.block, indent)})`;
    case "call":
      return writeArgs(n.callee, n.args, indent, column, tail);
    case "member": {
      const target = write(n.target, indent, column, 0);
      if (n.args === undefined) return `${target}.${n.name}`;
      const head = `${target}.${n.name}`;
      const lastLine = head.split("\n").at(-1) ?? "";
      const start = head.includes("\n") ? width(lastLine) : column + width(head);
      const args = allFlat(n.args);
      const joined = args === undefined ? undefined : `(${args.join(", ")})`;
      return joined !== undefined && start + width(joined) + tail <= maxWidth ? `${head}${joined}` : writeArgs(head, n.args, indent, start - width(head), tail);
    }
    case "array":
      return writeList("[", n.items, "]", indent);
    case "tuple":
      return writeList("(", n.items, ")", indent);
    case "struct": {
      const inner = indent + step;
      const fields = n.fields.map((f) => {
        const notes = f.value.kind === "noted" ? notesAt(f.value.notes, inner) : "";
        const value = f.value.kind === "noted" ? f.value.node : f.value;
        const written = flat(value) === f.name ? f.name : `${f.name}: ${write(value, inner, inner + width(f.name) + 2, 1)}`;
        return `${newline(inner)}${notes}${written},`;
      });
      return `${n.name} {${fields.join("")}${newline(indent)}}`;
    }
    case "not":
      return `!${write(n.operand, indent, column + 1, tail)}`;
    case "infix":
      return writeInfix(n, indent, column, tail);
    case "is":
      return `${write(n.target, indent, column, 0)} is ${n.pattern}`;
    case "paren":
      return `(${write(n.inner, indent, column + 1, tail + 1)})`;
    case "closure":
      return `{ ${n.params.join(", ")} =>${newline(indent + step)}${writeBlock(n.body, indent + step)}${newline(indent)}}`;
    case "if":
      return writeIf(n, indent, column);
    case "match": {
      const inner = indent + step;
      const arms = n.arms.map((a) => `${newline(inner)}${writeArm(a, inner)}`).join("");
      return `match ${writeHeader(n.scrutinee, indent, column + 6)} {${arms}${newline(indent)}}`;
    }
  }
};

const writeStatement = (s: Statement, indent: number): string => {
  const notes = notesAt(s.notes, indent);
  if (s.kind === "guard") {
    const inner = indent + step;
    return `${notes}if ${writeHeader(s.cond, indent, indent + 3)} {${newline(inner)}return ${write(s.value, inner, inner + 7, 0)}${newline(indent)}}`;
  }
  const head = `let ${s.name} = `;
  return `${notes}${head}${write(s.value, indent, indent + width(head), 0)}`;
};

const writeBlock = (b: Block, indent: number): string =>
  [...b.statements.map((s) => writeStatement(s, indent)), withNotes(b.value, indent, indent, 0)].join(newline(indent));

const none: Size = { lets: 0, operators: 0, elseIfs: 0 };
const total = (sizes: readonly Size[]): Size =>
  sizes.reduce((a, b) => ({ lets: a.lets + b.lets, operators: a.operators + b.operators, elseIfs: a.elseIfs + b.elseIfs }), none);

const childrenOf = (n: Node): readonly Node[] => {
  switch (n.kind) {
    case "text":
      return [];
    case "noted":
      return [n.node];
    case "call":
      return n.args;
    case "member":
      return [n.target, ...(n.args ?? [])];
    case "array":
    case "tuple":
      return n.items;
    case "struct":
      return n.fields.map((f) => f.value);
    case "not":
      return [n.operand];
    case "infix":
      return n.operands;
    case "is":
      return [n.target];
    case "paren":
      return [n.inner];
    case "closure":
    case "block":
      return [];
    case "if":
      return [n.cond];
    case "match":
      return [n.scrutinee];
  }
};

const blocksOf = (n: Node): readonly Block[] => {
  switch (n.kind) {
    case "closure":
      return [n.body];
    case "block":
      return [n.block];
    case "if":
      return [n.whenTrue, n.whenFalse];
    case "match":
      return n.arms.map((a) => a.body);
    default:
      return [];
  }
};

const sizeOfNode = (n: Node): Size =>
  total([
    {
      lets: 0,
      operators: n.kind === "infix" && (n.symbol === "&&" || n.symbol === "||") ? n.operands.length - 1 : 0,
      elseIfs: n.kind === "if" && elseIfOf(n.whenFalse) !== undefined ? 1 : 0,
    },
    ...childrenOf(n).map(sizeOfNode),
    ...blocksOf(n).map(sizeOfBlock),
  ]);

const sizeOfBlock = (b: Block): Size =>
  total([
    ...b.statements.map((s): Size =>
      s.kind === "let" ? total([{ ...none, lets: 1 }, sizeOfNode(s.value)]) : total([{ ...none, elseIfs: 1 }, sizeOfNode(s.cond), sizeOfNode(s.value)])),
    sizeOfNode(b.value),
  ]);

const deepest = (depths: readonly Depth[]): Depth =>
  depths.reduce((a, b) => ({ nesting: Math.max(a.nesting, b.nesting), chain: Math.max(a.chain, b.chain) }), { nesting: 0, chain: 0 });
const deeper = (d: Depth, nesting: number, chain: number): Depth => ({ nesting: d.nesting + nesting, chain: d.chain + chain });

const depthOfNode = (n: Node): Depth => {
  switch (n.kind) {
    case "text":
      return deepest([]);
    case "noted":
      return depthOfNode(n.node);
    case "infix":
      return deeper(deepest(n.operands.map(depthOfNode)), 1, n.operands.length - 1);
    case "if": {
      const next = elseIfOf(n.whenFalse);
      return deepest([
        deeper(depthOfNode(n.cond), 1, 1),
        deeper(depthOfBlock(n.whenTrue), 1, 2),
        next === undefined ? deeper(depthOfBlock(n.whenFalse), 1, 2) : deeper(depthOfNode(next), 0, 1),
      ]);
    }
    case "match":
      return deepest([deeper(depthOfNode(n.scrutinee), 1, 1), ...n.arms.map((a) => deeper(depthOfBlock(a.body), 1, 2))]);
    case "closure":
      return deeper(depthOfBlock(n.body), 1, 2);
    case "block":
      return deeper(depthOfBlock(n.block), 1, 1);
    default:
      return deeper(deepest(childrenOf(n).map(depthOfNode)), 1, 1);
  }
};

const depthOfBlock = (b: Block): Depth => {
  const found: Depth[] = [];
  let lets = 0;
  for (const s of b.statements) {
    if (s.kind === "let") {
      found.push(deeper(depthOfNode(s.value), 0, lets));
      lets += 1;
    } else found.push(deeper(depthOfNode(s.cond), 1, lets + 1), deeper(depthOfNode(s.value), 1, lets + 2));
  }
  return deepest([...found, deeper(depthOfNode(b.value), 0, lets)]);
};

const text = (s: string): Node => ({ kind: "text", text: s });

const inside = (n: Node, f: (n: Node) => Node): Node => (n.kind === "noted" ? { ...n, node: inside(n.node, f) } : f(n));

const paren = (n: Node): Node => inside(n, (inner) => ({ kind: "paren", inner }));

const isPostfixSafe = (n: Node): boolean => ["text", "call", "member", "array", "paren", "block"].includes(n.kind);

const postfix = (n: Node): Node => (isPostfixSafe(n) ? n : n.kind === "noted" ? { kind: "block", block: { statements: [], value: n } } : paren(n));

export const Layout = {
  text,
  paren,
  inside,

  noted: (notes: readonly string[], node: Node): Node =>
    notes.length === 0 ? node : node.kind === "noted" ? { ...node, notes: [...notes, ...node.notes] } : { kind: "noted", notes, node },

  not: (operand: Node): Node => inside(operand, (n) => ({ kind: "not", operand: isPostfixSafe(n) || n.kind === "not" || n.kind === "struct" ? n : paren(n) })),

  infix: (symbol: string, ...operands: readonly Node[]): Node => {
    const [first, ...rest] = operands;
    const bare: Node = { kind: "infix", symbol, operands: first?.kind === "noted" ? [first.node, ...rest] : operands };
    return first?.kind === "noted" ? { ...first, node: bare } : bare;
  },

  member: (target: Node, name: string, args?: readonly Node[]): Node => ({ kind: "member", target: postfix(target), name, ...(args === undefined ? {} : { args }) }),

  writeBlock,
  write,
  sizeOf: sizeOfBlock,
  depthOf: depthOfBlock,
  maxWidth,
};
