import type { TlcOutcome } from "./tlc.ts";

export type Decision = "holds" | "violated" | "observed" | "unobserved" | "undetermined";

export type Comparison =
  | { readonly kind: "match"; readonly decision: Decision }
  | { readonly kind: "mismatch"; readonly reduced: Decision; readonly full: Decision }
  | { readonly kind: "undetermined"; readonly reduced: Decision; readonly full: Decision };

export const decisionOf = (o: TlcOutcome): Decision => {
  switch (o.kind) {
    case "exhausted":
      return "holds";
    case "violated":
      return "violated";
    case "observed":
      return "observed";
    case "unobserved":
      return "unobserved";
    case "partial":
    case "error":
      return "undetermined";
  }
};

export const compareOutcomes = (reduced: TlcOutcome, full: TlcOutcome): Comparison => {
  const r = decisionOf(reduced);
  const f = decisionOf(full);
  if (r === "undetermined" || f === "undetermined") return { kind: "undetermined", reduced: r, full: f };
  return r === f ? { kind: "match", decision: r } : { kind: "mismatch", reduced: r, full: f };
};

const labels: Readonly<Record<Decision, string>> = {
  holds: "成立",
  violated: "違反",
  observed: "到達",
  unobserved: "到達せず",
  undetermined: "判定できず",
};

export const describeComparison = (c: Comparison): string => {
  switch (c.kind) {
    case "match":
      return `一致 (${labels[c.decision]})`;
    case "mismatch":
      return `不一致 (縮約あり ${labels[c.reduced]}、縮約なし ${labels[c.full]})`;
    case "undetermined":
      return `比較できず (縮約あり ${labels[c.reduced]}、縮約なし ${labels[c.full]})`;
  }
};
