import type { Ident } from "../ir/name.ts";
import type { ScopeDef } from "../ir/ir.ts";
import { groupFileSuffix } from "./plan.ts";
import type { ScopeGroup } from "./plan.ts";

export type ScopePlan = {
  readonly scope: ScopeDef;
  readonly groups: readonly ScopeGroup[];
};

const listOf = (names: readonly Ident[]): string => (names.length === 0 ? "なし" : names.join("、"));

export const renderConeReport = (moduleName: string, plans: readonly ScopePlan[]): string => {
  const lines: string[] = ["## 影響錐の縮約で除いたもの (判定に影響しない)", ""];
  lines.push("scope ごとに、不変条件と到達確認を影響錐が近いものにまとめ、まとめた対象の判定に影響しない要素を、検査用の Quint から除く。値の集合は絞らないので、値の組み合わせは失われない。全体のモデル session.qnt は縮約しない。", "");
  lines.push("除くのは、対象の式が読まない状態変数と、その状態変数への代入、錐の中の状態変数を変えないアクション、使われなくなった選択、束縛、定数、関数である。錐の中の状態変数を変えるアクションのガードが読む状態変数は、除かずに錐へ加える。選択は、空の集合から選ぶと実行できなくなるため、定数の集合から選び、空でないと分かるものだけを除く。", "");
  lines.push("状態変数の中のレコードは、縮約後の式のどこからも読まれず、その値が読まれる項目の値にも影響しない項目を除く。レコード全体を比較する型、Set の要素の数や有無を調べる型、Map のキーになる型の項目は、同一性に関わるため除かない。すべての項目が不要になったレコードは、常に true の項目 present を 1 個だけ持たせる。", "");
  for (const { scope, groups } of plans) {
    lines.push(`### ${scope.name}`, "");
    for (const [index, group] of groups.entries()) {
      const { reduction } = group;
      lines.push(`- 生成物: ${moduleName}.${scope.name}${groupFileSuffix(index, groups.length)}.qnt`);
      lines.push(`  - 対象の不変条件: ${listOf(group.invariants)}`);
      lines.push(`  - 対象の到達確認: ${listOf(group.reaches)}`);
      lines.push(`  - 残した状態変数: ${listOf(reduction.vars)}`);
      lines.push(`  - 除いた状態変数: ${listOf(reduction.removed.vars)}`);
      lines.push(`  - 除いたアクション: ${listOf(reduction.removed.actions)}`);
      lines.push(`  - 除いた定数: ${listOf(reduction.removed.consts)}`);
      lines.push(`  - 除いた関数: ${listOf(reduction.removed.fns)}`);
      lines.push(`  - 除いた選択と束縛: ${reduction.removed.bindings} 個 (除いたアクションのものを含む)`);
      lines.push(`  - 除いたレコードの項目: ${reduction.removed.fields.length === 0 ? "なし" : reduction.removed.fields.map((f) => `${f.type} の ${f.fields.join("、")}`).join("、")}`);
    }
    lines.push("");
  }
  return `${lines.join("\n").trimEnd()}\n`;
};
