export type FigureName = "date" | "requirements" | "decisions" | "invariants" | "unaddressed" | "notApplied" | "scopes" | "mutants";
export type Figures = Readonly<Record<FigureName, string>>;

type Trace = Readonly<Record<"requirements" | "decisions" | "invariants" | "unaddressed" | "notApplied" | "mutants", readonly unknown[]>>;

const countOf = (items: readonly unknown[]): string => items.length.toLocaleString("en-US");

export const figuresOf = (trace: Trace, scopes: readonly unknown[], date: string): Figures => ({
  date,
  requirements: countOf(trace.requirements),
  decisions: countOf(trace.decisions),
  invariants: countOf(trace.invariants),
  unaddressed: countOf(trace.unaddressed),
  notApplied: countOf(trace.notApplied),
  scopes: countOf(scopes),
  mutants: countOf(trace.mutants),
});

export const render = (page: string, figures: Figures): string => {
  const values = new Map<string, string>(Object.entries(figures));
  const used = new Set<string>();
  const rendered = page.replaceAll(/\{\{([^{}]*)\}\}/gu, (_, name: string) => {
    const value = values.get(name);
    if (value === undefined) throw new Error(`値の無い差し込み口があります: ${name}`);
    used.add(name);
    return value;
  });
  const unused = [...values.keys()].filter((name) => !used.has(name));
  if (unused.length > 0) throw new Error(`ページに差し込み口がありません: ${unused.join(", ")}`);
  return rendered;
};
