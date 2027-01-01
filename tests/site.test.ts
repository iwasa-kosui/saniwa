import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const root = new URL("../", import.meta.url);
const read = (path: string): string => readFileSync(new URL(path, root), "utf8");
const page = read("site/public/index.html");

const entities: ReadonlyMap<string, string> = new Map([["amp", "&"], ["lt", "<"], ["gt", ">"], ["quot", '"'], ["#39", "'"]]);

const textOf = (html: string): string =>
  html.replaceAll(/<[^>]*>/gu, "").replaceAll(/&([^&;\s]+);/gu, (reference, name: string) => {
    const character = entities.get(name);
    if (character === undefined) throw new Error(`戻せない実体参照があります: ${reference}`);
    return character;
  });

const trimmedLines = (text: string): readonly string[] => text.split("\n").map((line) => line.trim());

const withoutOuterBlanks = (lines: readonly string[]): readonly string[] => {
  const first = lines.findIndex((line) => line !== "");
  return first < 0 ? [] : lines.slice(first, lines.findLastIndex((line) => line !== "") + 1);
};

const fragmentsOf = (inner: string): readonly (readonly string[])[] =>
  inner
    .split(/^.*<span class="gap">.*$/mu)
    .map((part) => withoutOuterBlanks(trimmedLines(textOf(part))))
    .filter((lines) => lines.length > 0);

const containsRun = (lines: readonly string[], run: readonly string[]): boolean =>
  lines.some((_, start) => run.every((line, offset) => lines[start + offset] === line));

const attribute = (attributes: string, name: string): string | undefined =>
  new RegExp(`(?:^|\\s)${name}="([^"]*)"`, "u").exec(attributes)?.[1];

const preBlocks = (html: string): readonly { readonly source: string | undefined; readonly inner: string }[] =>
  [...html.matchAll(/<pre\b([^>]*)>([\s\S]*?)<\/pre>/gu)].map(([, attributes = "", inner = ""]) => ({ source: attribute(attributes, "data-source"), inner }));

const excerpts = preBlocks(page).flatMap(({ source, inner }) => (source === undefined ? [] : [{ source, fragments: fragmentsOf(inner) }]));

const valuesOf = (name: string): readonly string[] =>
  [...page.matchAll(new RegExp(`<[a-z][^>]*?\\s${name}="([^"]*)"`, "gu"))].map(([, value = ""]) => value);

describe("公開ドキュメントページ", () => {
  it("figure.excerpt の pre は、すべて data-source を持つ", () => {
    const figures = [...page.matchAll(/<figure class="excerpt">([\s\S]*?)<\/figure>/gu)].map(([, inner = ""]) => preBlocks(inner));
    expect(figures.length).toBeGreaterThan(0);
    expect(figures.filter((blocks) => blocks.length === 0 || blocks.some(({ source }) => source === undefined))).toEqual([]);
  });

  it("抜粋の断片は、すべて対象のファイルに実在する", () => {
    expect(excerpts.length).toBeGreaterThan(0);
    expect(excerpts.filter(({ fragments }) => fragments.length === 0)).toEqual([]);
    const missing = excerpts.flatMap(({ source, fragments }) => {
      const lines = trimmedLines(read(source));
      return fragments.filter((fragment) => !containsRun(lines, fragment)).map((fragment) => ({ source, fragment }));
    });
    expect(missing).toEqual([]);
  });

  it("ページ内リンクと aria-controls の参照先が存在し、id は重複しない", () => {
    const ids = valuesOf("id");
    const anchors = valuesOf("href").filter((href) => href.startsWith("#")).map((href) => href.slice(1));
    const controlled = valuesOf("aria-controls").flatMap((value) => value.split(/\s+/u));
    expect(anchors.length).toBeGreaterThan(0);
    expect(controlled.length).toBeGreaterThan(0);
    expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
    expect([...anchors, ...controlled].filter((target) => !ids.includes(target))).toEqual([]);
  });
});
