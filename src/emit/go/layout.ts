import { Doc } from "../doc.ts";

// gofmt は、閉じ括弧の前で改行した列に末尾のコンマを、続く行の項目に桁揃えを求める。
// どちらも改行の位置が決まるまで定まらないので、目印を置いて、行に分けた後で置き換える
const trailingComma = "\uE000";
const alignment = "\uE001";

const levelPattern = /^(?: {2})*/u;
const alignedPattern = new RegExp(`^(\\t*)([^\\s${alignment}]+)${alignment}`, "u");

type Line = { readonly text: string; readonly cell?: { readonly indent: string; readonly head: string; readonly rest: string } };

const lineOf = (raw: string, next: string | undefined): Line => {
  const indented = raw.replace(levelPattern, (spaces) => "\t".repeat(spaces.length / 2));
  const text = indented.replace(new RegExp(`${trailingComma}$`, "u"), ",").replaceAll(trailingComma, "");
  const found = alignedPattern.exec(text);
  const depth = (s: string): number => levelPattern.exec(s)?.[0].length ?? 0;
  // 値が複数の行にわたる項目は、前後の行と揃えない
  if (found === null || (next !== undefined && depth(next) > depth(raw))) return { text };
  const [whole, indent = "", head = ""] = found;
  return { text, cell: { indent, head, rest: text.slice(whole.length) } };
};

export const Layout = {
  align: alignment,

  list: (open: Doc, items: readonly Doc[], close: Doc): Doc =>
    items.length === 0
      ? [open, close]
      : Doc.group([open, Doc.indent([Doc.soft, Doc.joined(items, [",", Doc.line]), trailingComma]), Doc.soft, close]),

  block: (head: Doc, lines: readonly Doc[], close: Doc = "}"): Doc => [head, Doc.indent([Doc.hard, Doc.joined(lines, Doc.hard)]), Doc.hard, close],

  // 1行に収まる短い関数は、gofmt がそのまま残す
  short: (doc: Doc): string | undefined => {
    const text = Doc.render(doc, Number.MAX_SAFE_INTEGER);
    return text.includes("\n") || text.length > 90 ? undefined : text;
  },

  render: (doc: Doc, width: number): string => {
    const raw = Doc.render(doc, width).split("\n");
    const lines = raw.map((l, i) => lineOf(l, raw[i + 1]));
    const out: string[] = [];
    for (let i = 0; i < lines.length; ) {
      const first = lines[i];
      if (first === undefined) break;
      if (first.cell === undefined) {
        out.push(first.text.replaceAll(alignment, " "));
        i += 1;
        continue;
      }
      const { indent } = first.cell;
      let end = i;
      while (lines[end]?.cell?.indent === indent) end += 1;
      const cells = lines.slice(i, end).flatMap((l) => l.cell ?? []);
      const column = Math.max(...cells.map((c) => c.head.length));
      for (const c of cells) out.push(`${indent}${c.head.padEnd(column)} ${c.rest.replaceAll(alignment, " ")}`);
      i = end;
    }
    return `${out.join("\n")}\n`;
  },
};
