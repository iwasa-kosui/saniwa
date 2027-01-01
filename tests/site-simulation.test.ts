import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { apply, explore, initialWorld, operations, render, viewOf } from "../site/simulation/explore.ts";
import type { OperationName } from "../site/simulation/explore.ts";

const simulation = explore();

const transitionAt = (state: number, operation: OperationName) => simulation.transitions[state]?.[simulation.operations.indexOf(operation)] ?? null;

const follow = (path: readonly OperationName[]) => {
  let state = simulation.initial;
  return path.map((operation) => {
    const transition = transitionAt(state, operation);
    if (transition === null) throw new Error(`${operation} は選択できません`);
    state = transition.to;
    return { outcome: transition.outcome, error: transition.error, token: simulation.states[state]?.token };
  });
};

const randomFrom = (seed: number) => {
  let value = seed;
  return (bound: number): number => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return (value >>> 16) % bound;
  };
};

const issued = ["startRequest", "login", "consent", "complete"] as const;

describe("状態遷移シミュレーターの表", () => {
  it("コミット済みの simulation.js は、探索し直した結果と一致する", () => {
    const committed = readFileSync(new URL("../site/public/simulation.js", import.meta.url), "utf8");
    expect(committed, "`node site/simulation/main.ts` で再生成してください").toBe(render(simulation));
  });

  it("ランダムな操作列は、生成コードと表で同じ結果になる", () => {
    const random = randomFrom(20_260_101);
    for (let sequence = 0; sequence < 200; sequence += 1) {
      let world = initialWorld;
      let state = simulation.initial;
      const path: OperationName[] = [];
      for (let turn = 0; turn < 15; turn += 1) {
        const steps = operations.flatMap((operation) => {
          const step = apply(world, operation);
          const transition = transitionAt(state, operation);
          const actual = step === undefined ? null : { view: viewOf(step.world), outcome: step.outcome, error: step.error };
          const tabled = transition === null ? null : { view: simulation.states[transition.to], outcome: transition.outcome, error: transition.error };
          expect(tabled, `${sequence}本目: ${[...path, operation].join(" → ")}`).toEqual(actual);
          return step === undefined || transition === null ? [] : [{ operation, world: step.world, to: transition.to }];
        });
        const chosen = steps[random(steps.length)];
        if (chosen === undefined) throw new Error("選択できる操作がありません");
        path.push(chosen.operation);
        world = chosen.world;
        state = chosen.to;
      }
    }
  });

  it("通常のログインから、トークンを取得できる", () => {
    const steps = follow([...issued, "exchange"]);
    expect(steps.map(({ outcome }) => outcome)).toEqual(Array(5).fill("Applied"));
    expect(steps.at(-1)?.token).toBe("Active");
  });

  it("同じ認可コードの2回目の交換は、トークンを失効させる", () => {
    expect(follow([...issued, "exchange", "exchange"]).at(-1)).toEqual({ outcome: "AppliedWithError", error: "CodeReplayed", token: "Revoked" });
  });

  it("誤った code_verifier の交換と、期限切れの交換は拒否する", () => {
    const refused = { outcome: "Refused", error: "InvalidGrant", token: "None" };
    expect(follow([...issued, "exchangeWrongVerifier"]).at(-1)).toEqual(refused);
    expect(follow([...issued, "wait", "exchange"]).at(-1)).toEqual(refused);
  });
});
