import { describe, expect, it } from "vitest";
import { sessionModule } from "../models/session/index.ts";
import { implementationOptions } from "../src/cli/options.ts";
import {
  action, arm, assign, bind, bool, choice, defineEnum, defineId, defineModule, defineString, defineSum, err, guard, ifElse, initial, int, intT, letIn, mapLit,
  mapOf, matchOption, ok, pick, respond, setLit, setOf, some, stateVar, stepMatchResult, steps, unitT, withoutResponse,
} from "../src/dsl/core.ts";
import type { DeclaredBody, IntD, PlainBody, X } from "../src/dsl/core.ts";
import { emitBlood } from "../src/emit/blood/emit.ts";
import { emitGo } from "../src/emit/go/emit.ts";
import { lowerActions } from "../src/emit/implementation/lower.ts";
import { emitJava } from "../src/emit/java/emit.ts";
import { emitRust } from "../src/emit/rust/emit.ts";
import { emitTypeScript } from "../src/emit/typescript/emit.ts";
import { evaluateFn, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import type { Module } from "../src/ir/ir.ts";
import { Ident } from "../src/ir/name.ts";
import { testConstraint, testProvenance } from "./fixtures/provenance.ts";
import { responseScenarioOf } from "./support/response-scenario.ts";

const ItemId = defineId("ItemId");
const Denied = defineEnum("Denied", ["Closed"]);
const Unrelated = defineEnum("Unrelated", ["Nothing"]);
const Page = defineSum("Page", { Shown: intT, Missing: unitT });
const Password = defineString("Password", { charset: "ascii", secret: true, constraint: testConstraint("password") });

const itemIds = choice("itemIds", setOf(ItemId), setLit(ItemId, ItemId.lit("i1")));
const maxCount = choice("maxCount", intT, int(3));
const items = stateVar("items", mapOf(ItemId, intT));
const audit = stateVar("audit", setOf(ItemId));

type IdX = ReturnType<typeof ItemId.lit>;
type Declare = (id: IdX, amount: X<IntD>, inner: PlainBody) => PlainBody | DeclaredBody;

const pageOf = (id: IdX) => ifElse(items.has(id), Page.of("Shown", items.at(id)), Page.of("Missing"));

const responding: Declare = (id, _amount, inner) => respond(Page, ["refusal", Denied], "applied", () => pageOf(id), inner);

const touchOf = (declare: Declare) =>
  action("touch", "項目を更新する", pick("id", itemIds, (id) =>
    bind("amount", int(1), (amount) =>
      declare(id, amount, steps(
        guard(items.has(id)),
        stepMatchResult(ifElse(items.at(id).lt(int(1)), ok(id, Denied), err(ItemId, Denied.of("Closed"))), {
          Ok: arm("accepted", () => [assign(items, items.put(id, amount)), assign(audit, audit.union(setLit(ItemId, id)))]),
          Err: () => [guard(bool(false))],
        }),
      )))));

const moduleOf = (declare: Declare): Module =>
  defineModule({
    name: "small",
    ...testProvenance,
    types: [ItemId, Denied, Unrelated, Page, Password],
    externs: [],
    consts: [itemIds, maxCount],
    fns: [],
    vars: [items, audit],
    init: steps(initial(items, mapLit(ItemId, intT, [])), initial(audit, setLit(ItemId))),
    actions: [touchOf(declare)],
    invariants: [],
    reaches: [],
    typeAbstractions: [],
    fnAbstractions: [],
    scopes: [],
  });

const reasonsOf = (m: Module): string => {
  const r = lowerActions(m, { environment: [] });
  return r.ok ? "" : r.error.map((e) => `${e.target}: ${e.reason}`).join("\n");
};

describe("評価器で確かめる操作の応答", () => {
  const lowered = lowerActions(sessionModule, implementationOptions);
  if (!lowered.ok) throw new Error(JSON.stringify(lowered.error));
  const { module: model } = lowered.value;

  it.each(responseScenarioOf(model))("$label", ({ fn, args, expected }) => {
    const r = evaluateFn(model, referenceExterns, fn, args);
    if (!r.ok) throw new Error(r.error.message);
    expect(key(r.value)).toBe(expected);
  });
});

describe("応答の宣言", () => {
  it("操作の結果に応答を含め、応答を決める関数を、公開せずに生成する", () => {
    const r = lowerActions(moduleOf(responding), { environment: [] });
    if (!r.ok) throw new Error(JSON.stringify(r.error));
    const { module: m } = r.value;
    const fieldsOf = (name: string) => {
      const d = m.types.find((t) => t.name === name);
      return d?.kind === "record" ? d.fields.map((f) => f.name as string) : d?.kind === "sum" ? d.variants.map((v) => `${v.name}(${v.payload?.kind === "named" ? v.payload.name : ""})`) : [];
    };
    expect(fieldsOf("TouchOutcome")).toEqual(["Applied(TouchApplied)", "Refused(TouchRefused)", "NotApplicable(Page)"]);
    expect(fieldsOf("TouchApplied")).toEqual(["state", "response"]);
    expect(fieldsOf("TouchRefused")).toEqual(["error", "response"]);
    expect(m.fns.map((f) => f.name)).toEqual(["touchResponse", "touch"]);
    expect(m.publicFns).toEqual(["touch"]);
  });

  it("状態を変えて失敗を返す結果は、変わった後の状態と拒否の理由で応答を決める", () => {
    const failing = action("touch", "項目を更新する", pick("id", itemIds, (id) =>
      respond(Page, ["refusal", Denied], "applied", (refusal, applied) => ifElse(applied, matchOption(refusal, { Some: arm("reason", () => pageOf(id)), None: () => Page.of("Missing") }), Page.of("Missing")),
        steps(guard(items.has(id).not()), stepMatchResult(err(ItemId, Denied.of("Closed")), {
          Ok: arm("accepted", () => []),
          Err: () => [assign(items, items.put(id, int(7)))],
        })))));
    const r = lowerActions({ ...moduleOf(responding), actions: [failing] }, { environment: [] });
    if (!r.ok) throw new Error(JSON.stringify(r.error));
    const state: Value = { kind: "record", fields: { items: { kind: "map", entries: [] } } };
    const result = evaluateFn(r.value.module, referenceExterns, "touch", [state, { kind: "record", fields: { id: "i1" } }]);
    if (!result.ok) throw new Error(result.error.message);
    expect(key(result.value)).toBe(key({
      kind: "variant",
      tag: "AppliedWithError",
      payload: {
        kind: "record",
        fields: {
          state: { kind: "record", fields: { items: { kind: "map", entries: [["i1", 7]] } } },
          error: { kind: "variant", tag: "Closed" },
          response: { kind: "variant", tag: "Shown", payload: 7 },
        },
      },
    }));
  });

  it("操作が適用されたかを、Applied では真、Refused と NotApplicable では偽として応答の式に渡す", () => {
    const flagged: Declare = (_id, _amount, inner) => respond(Page, ["refusal", Denied], "applied", (_refusal, applied) => ifElse(applied, Page.of("Shown", int(1)), Page.of("Missing")), inner);
    const r = lowerActions(moduleOf(flagged), { environment: [] });
    if (!r.ok) throw new Error(JSON.stringify(r.error));
    const responseOf = (entries: readonly (readonly [string, number])[], id: string): string => {
      const state: Value = { kind: "record", fields: { items: { kind: "map", entries: entries.map(([k, v]) => [k, v]) } } };
      const result = evaluateFn(r.value.module, referenceExterns, "touch", [state, { kind: "record", fields: { id } }]);
      if (!result.ok) throw new Error(result.error.message);
      return key(result.value);
    };
    const missing = "response:Missing";
    expect(responseOf([["i1", 0]], "i1")).toContain("response:Shown(1)");
    expect(responseOf([["i1", 1]], "i1")).toContain(`Refused(<error:Closed,${missing}>)`);
    expect(responseOf([], "i1")).toBe("NotApplicable(Missing)");
  });

  it("応答を返さないと宣言した操作は、結果の型を変えない", () => {
    const r = lowerActions(moduleOf((_id, _amount, inner) => withoutResponse("画面を返さないため", inner)), { environment: [] });
    if (!r.ok) throw new Error(JSON.stringify(r.error));
    const outcome = r.value.module.types.find((t) => t.name === "TouchOutcome");
    expect(outcome?.kind === "sum" ? outcome.variants.map((v) => (v.payload?.kind === "named" ? v.payload.name : "")) : []).toEqual(["SmallState", "Denied", ""]);
    expect(r.value.module.fns.map((f) => f.name)).toEqual(["touch"]);
  });

  it.each<readonly [string, Declare, string]>([
    ["宣言が無い", (_id, _amount, inner) => inner, "アクション touch: 応答の宣言がありません"],
    ["応答を返さない理由が空", (_id, _amount, inner) => withoutResponse("", inner), "アクション touch: 応答を返さない理由がありません"],
    ["bind で束縛した名前を参照する", (_id, amount, inner) => respond(Page, ["refusal", Denied], "applied", () => Page.of("Shown", amount), inner),
      "アクション touch: 応答の式が、bind で束縛した名前 amount を参照しています"],
    ["検査だけに使う履歴の変数を参照する", (id, _amount, inner) => respond(Page, ["refusal", Denied], "applied", () => ifElse(audit.contains(id), Page.of("Missing"), pageOf(id)), inner),
      "アクション touch: 応答の式が、検査だけに使う履歴の変数 audit を参照しています"],
    ["検査のために値を選ぶ定数を参照する", (_id, _amount, inner) => respond(Page, ["refusal", Denied], "applied", () => Page.of("Shown", maxCount), inner),
      "アクション touch: 検査のために値を選ぶ定数 maxCount"],
    ["拒否の引数の型が、失敗の型と異なる", (id, _amount, inner) => respond(Page, ["refusal", Unrelated], "applied", () => pageOf(id), inner),
      "アクション touch: 拒否の引数の型が、操作の失敗の型と異なります"],
    ["状態の Map を、キーの存在を確かめずに引く", (id, _amount, inner) => respond(Page, ["refusal", Denied], "applied", () => Page.of("Shown", items.at(id)), inner),
      "アクション touch: 応答の式が、キーの存在を確かめずに items.at(id) を引いています"],
    ["拒否の引数が、入力と同じ名前", (id, _amount, inner) => respond(Page, ["id", Denied], "applied", () => pageOf(id), inner),
      "アクション touch: 束縛した名前 id が"],
    ["適用の引数が、入力と同じ名前", (id, _amount, inner) => respond(Page, ["refusal", Denied], "id", () => pageOf(id), inner),
      "アクション touch: 束縛した名前 id が"],
    ["適用の引数が、拒否の引数と同じ名前", (id, _amount, inner) => respond(Page, ["refusal", Denied], "refusal", () => pageOf(id), inner),
      "アクション touch: 拒否の引数と適用の引数が、同じ名前 refusal です"],
    ["適用の引数が、状態変数と同じ名前", (id, _amount, inner) => respond(Page, ["refusal", Denied], "items", () => pageOf(id), inner),
      "アクション touch: 束縛した名前 items が"],
    ["秘密を含む値をまとめて比較する", (id, _amount, inner) => respond(Page, ["refusal", Denied], "applied", () => {
      const password = setLit(Password, Password.lit("a"));
      return ifElse(password.eq(password), pageOf(id), Page.of("Missing"));
    }, inner), "関数 touchResponse: 秘密を含む値を"],
  ])("%s と、生成に失敗する", (_label, declare, reason) => {
    expect(reasonsOf(moduleOf(declare))).toContain(reason);
  });

  const answering = (response: (id: IdX) => ReturnType<typeof pageOf>): Declare => (id, _amount, inner) =>
    respond(Page, ["refusal", Denied], "applied", () => response(id), inner);
  const missing = Page.of("Missing");
  const shown = (id: IdX) => Page.of("Shown", items.at(id));
  const positive = (id: IdX) => items.at(id).gt(int(0));

  it.each<readonly [string, (id: IdX) => ReturnType<typeof pageOf>, string]>([
    ["match の対象", (id) => matchOption(some(items.at(id)), { Some: arm("found", (found) => Page.of("Shown", found)), None: () => missing }), "items.at(id)"],
    ["if の条件", (id) => ifElse(positive(id), missing, missing), "items.at(id)"],
    ["let の値", (id) => letIn("found", items.at(id), (found) => Page.of("Shown", found)), "items.at(id)"],
    ["量化の本体", (id) => ifElse(setLit(ItemId, id).exists("other", positive), missing, missing), "items.at(other)"],
    ["条件が成り立たない側", (id) => ifElse(items.has(id), missing, shown(id)), "items.at(id)"],
    ["or の条件が成り立つ側", (id) => ifElse(items.has(id).or(items.has(id).not()), shown(id), missing), "items.at(id)"],
    ["内側の束縛がキーの名前を隠す位置", (id) => letIn("chosen", id, (chosen) => ifElse(
      items.has(chosen),
      matchOption(some(ItemId.lit("i2")), { Some: arm("chosen", shown), None: () => missing }),
      missing,
    )), "items.at(chosen)"],
    ["別の Map のキーの集合を量化した本体", () => ifElse(
      mapLit(ItemId, intT, [[ItemId.lit("i2"), int(1)]]).keys().exists("other", positive),
      missing,
      missing,
    ), "items.at(other)"],
    ["束縛した名前が Map の式の名前を隠す量化の本体", (id) => letIn("chosen", id, (chosen) => {
      const picked = (key: IdX) => ifElse(key.eq(ItemId.lit("i2")), items, mapLit(ItemId, intT, []));
      return ifElse(picked(chosen).keys().exists("chosen", (other) => picked(other).at(other).gt(int(0))), missing, missing);
    }), "<if>.at(chosen)"],
    ["mapPut で加えたキーと異なるキー", (id) => Page.of("Shown", items.put(ItemId.lit("i2"), int(1)).at(id)), "items.put(i2, 1).at(id)"],
    ["mapLit に無いキー", (id) => Page.of("Shown", mapLit(ItemId, intT, [[ItemId.lit("i2"), int(1)]]).at(id)), "mapLit(i2: 1).at(id)"],
    ["キーが分からない Map を mapBy で写した Map", (id) => Page.of("Shown", items.keys().mapBy("other", (other) => items.at(other)).at(id)),
      "items.keys().mapBy(other, items.at(other)).at(id)"],
    ["入力のキーと定数のキーを持つ mapLit", (id) => Page.of("Shown", mapLit(ItemId, intT, [[id, int(1)], [ItemId.lit("i2"), int(2)]]).at(id)),
      "mapLit(id: 1, i2: 2).at(id)"],
    ["同じ定数のキーを2つ持つ mapLit", () => Page.of("Shown", mapLit(ItemId, intT, [[ItemId.lit("i2"), int(1)], [ItemId.lit("i2"), int(2)]]).at(ItemId.lit("i2"))),
      "mapLit(i2: 1, i2: 2).at(i2)"],
  ])("%sで、キーを確かめずに状態の Map を引くと失敗する", (_label, response, lookup) => {
    expect(reasonsOf(moduleOf(answering(response)))).toContain(`アクション touch: 応答の式が、キーの存在を確かめずに ${lookup} を引いています`);
  });

  it.each<readonly [string, (id: IdX) => ReturnType<typeof pageOf>]>([
    ["contains が成り立つ側", (id) => ifElse(items.has(id), shown(id), missing)],
    ["not(contains) が成り立たない側", (id) => ifElse(items.has(id).not(), missing, shown(id))],
    ["not(contains) を含む or が成り立たない側", (id) => ifElse(items.has(id).not().or(bool(false)), missing, shown(id))],
    ["and の右辺", (id) => ifElse(items.has(id).and(positive(id)), shown(id), missing)],
    ["or の右辺", (id) => ifElse(items.has(id).not().or(positive(id)), missing, missing)],
    ["implies の右辺", (id) => ifElse(items.has(id).implies(positive(id)), missing, missing)],
    ["内側の条件と match", (id) => ifElse(items.has(id), matchOption(some(items.at(id)), { Some: arm("found", (found) => Page.of("Shown", found)), None: () => missing }), missing)],
    ["キーの集合の量化の本体", () => ifElse(items.keys().forall("other", positive), missing, missing)],
    ["キーの集合の畳み込みの本体", () => Page.of("Shown", items.keys().fold(int(0), "total", "other", (total, other) => total.add(items.at(other))))],
    ["キーの集合から mapBy で作る本体", (id) => ifElse(items.has(id), Page.of("Shown", items.keys().mapBy("other", (other) => items.at(other)).at(id)), missing)],
    ["mapPut で同じキーを加えた直後", (id) => Page.of("Shown", items.put(id, int(1)).at(id))],
    ["mapPut で別のキーを加えた、元の Map にキーがある位置", (id) => ifElse(items.has(id), Page.of("Shown", items.put(ItemId.lit("i2"), int(1)).at(id)), missing)],
    ["mapLit にあるキー", () => Page.of("Shown", mapLit(ItemId, intT, [[ItemId.lit("i2"), int(1)]]).at(ItemId.lit("i2")))],
    ["項目が1つの mapLit にある入力のキー", (id) => Page.of("Shown", mapLit(ItemId, intT, [[id, int(1)]]).at(id))],
    ["異なる定数のキーだけの mapLit にあるキー", () => Page.of("Shown", mapLit(ItemId, intT, [[ItemId.lit("i2"), int(1)], [ItemId.lit("i3"), int(2)]]).at(ItemId.lit("i3")))],
  ])("%sで状態の Map を引く応答は、キーが無くても評価に成功する", (_label, response) => {
    const r = lowerActions(moduleOf(answering(response)), { environment: [] });
    if (!r.ok) throw new Error(JSON.stringify(r.error));
    for (const entries of [[], [["i1", 0]], [["i1", 1]]] as const) {
      const state: Value = { kind: "record", fields: { items: { kind: "map", entries: entries.map(([k, v]) => [k, v]) } } };
      expect(evaluateFn(r.value.module, referenceExterns, "touch", [state, { kind: "record", fields: { id: "i1" } }]).ok).toBe(true);
    }
  });

  it("応答の関数の名前が、ほかの定義と重なれば失敗する", () => {
    const m = moduleOf(responding);
    const name = Ident.parse("touchResponse");
    if (!name.ok) throw new Error("名前が不正です");
    const clash: Module = { ...m, consts: m.consts.map((c) => (c.name === "maxCount" ? { ...c, name: name.value } : c)) };
    expect(reasonsOf(clash)).toContain("関数 touchResponse: 応答の関数の名前が、ほかの定義と重なっています");
  });

  it.each([["TypeScript", emitTypeScript], ["Go", emitGo], ["Java", emitJava], ["Rust", emitRust], ["Blood", emitBlood]] as const)(
    "%s の生成は、宣言の無い操作があると失敗する",
    (_language, emit) => {
      const actions = sessionModule.actions.map((a) => {
        if (a.name !== "loginAction") return a;
        const { response: _response, ...rest } = a;
        return rest;
      });
      const r = emit({ ...sessionModule, actions }, implementationOptions);
      expect(r.ok ? "" : r.error.map((e) => `${e.target}: ${e.reason}`).join("\n")).toContain("アクション loginAction: 応答の宣言がありません");
    },
  );
});
