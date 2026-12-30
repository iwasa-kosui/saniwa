export type Doc =
  | string
  | readonly Doc[]
  | { readonly kind: "line"; readonly flat: string; readonly hard?: true }
  | { readonly kind: "indent"; readonly doc: Doc }
  | { readonly kind: "group"; readonly doc: Doc };

const line: Doc = { kind: "line", flat: " " };
const soft: Doc = { kind: "line", flat: "" };
const hard: Doc = { kind: "line", flat: "", hard: true };

const joined = (docs: readonly Doc[], separator: Doc): Doc => docs.flatMap((d, i) => (i === 0 ? [d] : [separator, d]));
const indent = (doc: Doc): Doc => ({ kind: "indent", doc });
const group = (doc: Doc): Doc => ({ kind: "group", doc });

type Item = { readonly level: number; readonly flat: boolean; readonly doc: Doc };

const isList = (d: Doc): d is readonly Doc[] => Array.isArray(d);

const fits = (first: Item, rest: readonly Item[], room: number): boolean => {
  const stack: Item[] = [...rest, first];
  let left = room;
  while (left >= 0) {
    const item = stack.pop();
    if (item === undefined) return true;
    const { doc } = item;
    if (typeof doc === "string") left -= doc.length;
    else if (isList(doc)) for (const d of doc.toReversed()) stack.push({ ...item, doc: d });
    else if (doc.kind === "line") {
      if (doc.hard === true) return !item.flat;
      if (!item.flat) return true;
      left -= doc.flat.length;
    } else stack.push({ ...item, doc: doc.doc });
  }
  return false;
};

const render = (doc: Doc, width: number): string => {
  const stack: Item[] = [{ level: 0, flat: false, doc }];
  let out = "";
  let column = 0;
  for (let item = stack.pop(); item !== undefined; item = stack.pop()) {
    const { level, flat, doc: d } = item;
    if (typeof d === "string") {
      out += d;
      column += d.length;
    } else if (isList(d)) {
      for (const x of d.toReversed()) stack.push({ level, flat, doc: x });
    } else if (d.kind === "line") {
      if (flat && d.hard !== true) {
        out += d.flat;
        column += d.flat.length;
      } else {
        out = `${out.replace(/ +$/u, "")}\n${"  ".repeat(level)}`;
        column = level * 2;
      }
    } else if (d.kind === "indent") stack.push({ level: level + 1, flat, doc: d.doc });
    else {
      const flatItem: Item = { level, flat: true, doc: d.doc };
      stack.push(fits(flatItem, stack, width - column) ? flatItem : { level, flat: false, doc: d.doc });
    }
  }
  return out;
};

export const Doc = {
  line,
  soft,
  hard,
  joined,
  indent,
  group,
  render,
  list: (open: string, items: readonly Doc[], close: string, padded = false): Doc =>
    items.length === 0
      ? `${open}${close}`
      : group([open, indent([padded ? line : soft, joined(items, [",", line])]), { kind: "line", flat: padded ? " " : "" }, close]),
  block: (lines: readonly Doc[]): Doc => (lines.length === 0 ? "{}" : ["{", indent([hard, joined(lines, hard)]), hard, "}"]),
};
