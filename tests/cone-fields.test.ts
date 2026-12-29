import { describe, expect, it } from "vitest";
import {
  action,
  arm,
  assign,
  choice,
  defineId,
  defineModule,
  defineRecord,
  defineSum,
  fn1,
  initial,
  int,
  intT,
  invariant,
  mapLit,
  mapOf,
  matchSum,
  pick,
  setLit,
  setOf,
  stateVar,
  steps,
  unitT,
} from "../src/dsl/core.ts";
import { testConstraint, testProvenance } from "./fixtures/provenance.ts";
import { check } from "../src/check/check.ts";
import { reduceModule } from "../src/cone/reduce.ts";
import type { Reduced } from "../src/cone/reduce.ts";
import { emitQuint } from "../src/emit/quint/emit.ts";
import type { ActionDef, InvariantDef, Module } from "../src/ir/ir.ts";
import { Ident } from "../src/ir/name.ts";
import { sessionModule } from "../models/session/index.ts";
import { applyScope } from "../src/scope/apply.ts";

const must = <T>(r: { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: unknown }): T => {
  if (!r.ok) throw new Error(`失敗しました: ${JSON.stringify(r.error)}`);
  return r.value;
};
const ident = (s: string): Ident => must(Ident.parse(s));

const Key = defineId("Key");
const Rec = defineRecord("Rec", { a: intT, b: intT, c: intT });
const Entry = defineRecord("Entry", { k: Key, v: intT, noise: intT });
const Wrapped = defineSum("Wrapped", { Left: Rec, Right: unitT });

const store = stateVar("store", mapOf(Key, Rec));
const byRec = stateVar("byRec", mapOf(Rec, intT));
const log = stateVar("log", setOf(Entry));
const side = stateVar("side", intT);
const other = stateVar("other", intT);
const wrapped = stateVar("wrapped", Wrapped);

const keyChoices = choice("keyChoices", setOf(Key), setLit(Key, Key.lit("k1"), Key.lit("k2")));
const sample = Rec.make({ a: int(0), b: int(0), c: int(0) });

const readA = fn1({ name: "readA", summary: "a を読む" }, ["r", Rec], intT, (r) => r.get("a"));

const initialization = steps(
  initial(store, mapLit(Key, Rec, [])),
  initial(byRec, mapLit(Rec, intT, [])),
  initial(log, setLit(Entry)),
  initial(side, int(0)),
  initial(other, int(0)),
  initial(wrapped, Wrapped.of("Right")),
);

const putStore = action(
  "putStore",
  "store に値を入れる",
  pick("k", keyChoices, (k) =>
    steps(assign(store, store.put(k, Rec.make({ a: side, b: side.add(int(1)), c: other })))),
  ),
);
const bumpSide = action("bumpSide", "side を増やす", steps(assign(side, side.add(int(1)))));
const bumpOther = action("bumpOther", "other を増やす", steps(assign(other, other.add(int(1)))));
const logEntry = action(
  "logEntry",
  "log に記録する",
  pick("k", keyChoices, (k) => steps(assign(log, log.union(setLit(Entry, Entry.make({ k, v: side, noise: other })))))),
);
const wrap = action("wrap", "wrapped に Left を入れる", steps(assign(wrapped, Wrapped.of("Left", Rec.make({ a: side, b: other, c: int(0) })))));

const moduleOf = (actions: readonly ActionDef[], invariants: readonly InvariantDef[]): Module =>
  defineModule({
    name: "records",
    ...testProvenance,
    types: [Key, Rec, Entry, Wrapped],
    externs: [],
    consts: [keyChoices],
    fns: [readA],
    vars: [store, byRec, log, side, other, wrapped],
    init: initialization,
    actions,
    invariants,
    reaches: [],
    typeAbstractions: [],
    fnAbstractions: [],
    scopes: [],
  });

const target = (name: string) => ({ invariants: [ident(name)], reaches: [] });
const reduced = (m: Module, name: string): Reduced => must(reduceModule(m, target(name)));
const recordFields = (r: Reduced, type: string): readonly string[] => {
  const d = r.module.types.find((t) => t.name === type);
  return d?.kind === "record" ? d.fields.map((f) => f.name) : [];
};
const removedOf = (r: Reduced, type: string): readonly string[] => r.removed.fields.find((f) => f.type === type)?.fields ?? [];
const wellFormed = (r: Reduced): void => {
  const checked = check(r.module);
  expect(checked.ok ? [] : checked.error).toEqual([]);
  expect(emitQuint(r.module).ok).toBe(true);
};

const readsA = invariant("readsA", testConstraint("readsA"), store.keys().forall("k", (k) => store.at(k).get("a").ge(int(0))));
const comparesWhole = invariant("comparesWhole", testConstraint("comparesWhole"), store.at(Key.lit("k1")).eq(store.at(Key.lit("k2"))));
const readsViaFn = invariant("readsViaFn", testConstraint("readsViaFn"), store.keys().forall("k", (k) => readA.call(store.at(k)).ge(int(0))));
const entriesExist = invariant("entriesExist", testConstraint("entriesExist"), log.exists("e", (e) => e.get("v").ge(int(0))));
const entriesCounted = invariant("entriesCounted", testConstraint("entriesCounted"), log.size().le(int(10)));
const entriesContain = invariant(
  "entriesContain",
  testConstraint("entriesContain"),
  log.contains(Entry.make({ k: Key.lit("k1"), v: int(0), noise: int(0) })),
);
const keyedByRecord = invariant("keyedByRecord", testConstraint("keyedByRecord"), byRec.keys().forall("r", (r) => r.get("a").ge(int(0))));
const readsWrapped = invariant(
  "readsWrapped",
  testConstraint("readsWrapped"),
  matchSum(wrapped, { Left: arm("r", (r) => r.get("a").ge(int(0))), Right: () => int(1).ge(int(0)) }),
);
const readsKeys = invariant("readsKeys", testConstraint("readsKeys"), store.keys().size().le(int(2)));

describe("レコードの項目の縮約", () => {
  it("読まない項目を除き、その項目の式が読む状態変数も除く", () => {
    const m = moduleOf([putStore, bumpSide, bumpOther], [readsA]);
    const r = reduced(m, "readsA");
    expect(recordFields(r, "Rec")).toEqual(["a"]);
    expect(removedOf(r, "Rec")).toEqual(["b", "c"]);
    expect(r.vars).toEqual(["store", "side"]);
    expect(r.module.actions.map((a) => a.name)).toEqual(["putStore", "bumpSide"]);
    wellFormed(r);
  });

  it("読む項目の式が読む別の項目を残す", () => {
    const m = moduleOf([
      action(
        "chain",
        "a に b の値を写す",
        pick("k", keyChoices, (k) => steps(assign(store, store.put(k, Rec.make({ a: store.at(k).get("b"), b: side, c: other }))))),
      ),
      bumpSide,
      bumpOther,
    ], [readsA]);
    const r = reduced(m, "readsA");
    expect(recordFields(r, "Rec")).toEqual(["a", "b"]);
    expect(r.vars).toEqual(["store", "side"]);
    wellFormed(r);
  });

  it("関数を通して読む項目を残す", () => {
    const r = reduced(moduleOf([putStore, bumpSide, bumpOther], [readsViaFn]), "readsViaFn");
    expect(recordFields(r, "Rec")).toEqual(["a"]);
    wellFormed(r);
  });

  it("レコード全体の比較に使うレコードの項目を、すべて残す", () => {
    const r = reduced(moduleOf([putStore, bumpSide, bumpOther], [comparesWhole]), "comparesWhole");
    expect(recordFields(r, "Rec")).toEqual(["a", "b", "c"]);
    expect(r.removed.fields).toEqual([]);
    expect(r.vars).toEqual(["store", "side", "other"]);
    wellFormed(r);
  });

  it("存在量化だけで読む Set の要素の項目を除く", () => {
    const r = reduced(moduleOf([logEntry, bumpSide, bumpOther], [entriesExist]), "entriesExist");
    expect(recordFields(r, "Entry")).toEqual(["v"]);
    expect(r.vars).toEqual(["log", "side"]);
    wellFormed(r);
  });

  it("要素数を数える Set の要素の項目を、すべて残す", () => {
    const r = reduced(moduleOf([logEntry, bumpSide, bumpOther], [entriesCounted]), "entriesCounted");
    expect(recordFields(r, "Entry")).toEqual(["k", "v", "noise"]);
    expect(r.vars).toEqual(["log", "side", "other"]);
    wellFormed(r);
  });

  it("要素の有無を調べる Set の要素の項目を、すべて残す", () => {
    const r = reduced(moduleOf([logEntry, bumpSide, bumpOther], [entriesContain]), "entriesContain");
    expect(recordFields(r, "Entry")).toEqual(["k", "v", "noise"]);
    wellFormed(r);
  });

  it("Map のキーになるレコードの項目を、すべて残す", () => {
    const m = moduleOf([action("putKey", "byRec にキーを入れる", steps(assign(byRec, byRec.put(sample, side)))), bumpSide], [keyedByRecord]);
    const r = reduced(m, "keyedByRecord");
    expect(recordFields(r, "Rec")).toEqual(["a", "b", "c"]);
    wellFormed(r);
  });

  it("直和型の中のレコードの項目を除く", () => {
    const r = reduced(moduleOf([wrap, bumpSide, bumpOther], [readsWrapped]), "readsWrapped");
    expect(recordFields(r, "Rec")).toEqual(["a"]);
    expect(r.vars).toEqual(["side", "wrapped"]);
    wellFormed(r);
  });

  it("同じ型の値を読む式がなければ、項目を 1 つの定数の項目に置き換える", () => {
    const r = reduced(moduleOf([putStore, bumpSide, bumpOther], [readsKeys]), "readsKeys");
    expect(recordFields(r, "Rec")).toEqual(["present"]);
    expect(removedOf(r, "Rec")).toEqual(["a", "b", "c"]);
    expect(r.vars).toEqual(["store"]);
    wellFormed(r);
  });

  it("with の更新のうち、読まない項目への更新を除く", () => {
    const m = moduleOf([
      action(
        "update",
        "store の値の b と c を更新する",
        pick("k", keyChoices, (k) =>
          steps(assign(store, store.put(k, store.at(k).with({ a: side, b: other })))),
        ),
      ),
      bumpSide,
      bumpOther,
    ], [readsA]);
    const r = reduced(m, "readsA");
    const update = r.module.actions.find((a) => a.name === "update");
    expect(JSON.stringify(update)).not.toContain('"name":"b"');
    expect(r.vars).toEqual(["store", "side"]);
    wellFormed(r);
  });

  it("元のモジュールを変えない", () => {
    const m = moduleOf([putStore, bumpSide, bumpOther], [readsA]);
    const before = JSON.stringify(m);
    reduced(m, "readsA");
    expect(JSON.stringify(m)).toBe(before);
  });

  it("縮約をもう一度行っても変わらない", () => {
    const r = reduced(moduleOf([putStore, bumpSide, bumpOther, logEntry, wrap], [readsA]), "readsA");
    expect(JSON.stringify(reduced(r.module, "readsA").module)).toBe(JSON.stringify(r.module));
  });
});

describe("レコードの項目の縮約: 仮の項目の名前", () => {
  const Flagged = defineRecord("Flagged", { present: intT, extra: intT });
  const flagged = stateVar("flagged", mapOf(Key, Flagged));
  const putFlagged = action(
    "putFlagged",
    "flagged に値を入れる",
    pick("k", keyChoices, (k) => steps(assign(flagged, flagged.put(k, Flagged.make({ present: side, extra: other }))))),
  );
  const updateFlagged = action(
    "updateFlagged",
    "flagged の値の present を更新する",
    pick("k", keyChoices, (k) => steps(assign(flagged, flagged.put(k, flagged.at(k).with({ present: other }))))),
  );
  const flaggedKeys = invariant("flaggedKeys", testConstraint("flaggedKeys"), flagged.keys().size().le(int(2)));
  const moduleWithFlagged = defineModule({
    name: "flagged",
    ...testProvenance,
    types: [Key, Flagged],
    externs: [],
    consts: [keyChoices],
    fns: [],
    vars: [flagged, side, other],
    init: steps(initial(flagged, mapLit(Key, Flagged, [])), initial(side, int(0)), initial(other, int(0))),
    actions: [putFlagged, updateFlagged, bumpSide, bumpOther],
    invariants: [flaggedKeys],
    reaches: [],
    typeAbstractions: [],
    fnAbstractions: [],
    scopes: [],
  });

  it("元の項目と同じ名前の項目があっても、仮の項目が衝突せず、型の合うモデルになる", () => {
    const r = reduced(moduleWithFlagged, "flaggedKeys");
    expect(recordFields(r, "Flagged")).toHaveLength(1);
    expect(r.vars).toEqual(["flagged"]);
    wellFormed(r);
  });

  it("元の項目と同じ名前の項目があるとき、仮の項目の名前は元の項目の名前と異なる", () => {
    const r = reduced(moduleWithFlagged, "flaggedKeys");
    expect(recordFields(r, "Flagged")).not.toContain("present");
    expect(recordFields(r, "Flagged")).not.toContain("extra");
  });

  it("仮の項目を持つモジュールを縮約をもう一度行っても変わらない", () => {
    const r = reduced(moduleWithFlagged, "flaggedKeys");
    expect(JSON.stringify(reduced(r.module, "flaggedKeys").module)).toBe(JSON.stringify(r.module));
  });
});

describe("レコードの項目の縮約: セッションのモデル", () => {
  const checked = must(check(sessionModule));

  it("縮約した結果が静的検査を通り、Quint を生成でき、再縮約しても変わらない", () => {
    for (const scope of sessionModule.scopes) {
      const scoped = applyScope(checked, scope);
      const targets = [
        ...scope.invariants.map((i) => ({ invariants: [i], reaches: [] })),
        ...scope.reaches.map((r) => ({ invariants: [], reaches: [r] })),
      ];
      for (const t of targets) {
        const label = `${scope.name} ${[...t.invariants, ...t.reaches].join("、")}`;
        const r = must(reduceModule(scoped, t));
        const rechecked = check(r.module, { coverage: false });
        expect(rechecked.ok ? [] : rechecked.error, label).toEqual([]);
        expect(emitQuint(r.module).ok, label).toBe(true);
        expect(JSON.stringify(must(reduceModule(r.module, t)).module), label).toBe(JSON.stringify(r.module));
      }
    }
  });

  it("比較と要素数に使うレコードの項目を除かない", () => {
    const scope = sessionModule.scopes.find((x) => x.name === "exchangeBinding");
    if (scope === undefined) throw new Error("検査範囲 exchangeBinding がありません");
    const scoped = applyScope(checked, scope);
    const exchange = must(reduceModule(scoped, { invariants: [], reaches: [ident("reachExchange")] }));
    expect(exchange.removed.fields.some((f) => f.type === "Grant")).toBe(false);
    const login = sessionModule.scopes.find((x) => x.name === "promptLogin");
    if (login === undefined) throw new Error("検査範囲 promptLogin がありません");
    const cancelled = must(reduceModule(applyScope(checked, login), { invariants: [], reaches: [ident("reachCancelled")] }));
    expect(cancelled.removed.fields.some((f) => f.type === "Cancellation")).toBe(false);
    const consent = must(reduceModule(applyScope(checked, login), { invariants: [ident("consentRequired")], reaches: [] }));
    expect(consent.removed.fields.some((f) => f.type === "Consent")).toBe(false);
  });
});
