import { describe, expect, it } from "vitest";
import { classifyRandomReach, judgeRandomReach } from "../src/cli/reach.ts";

const reachedRun = { output: "[observed] reachA was observed in 3 trace(s)", timedOut: false };
const unreachedRun = { output: "[not observed] No trace reached reachA (59ms)\nerror: Observation not reached", timedOut: false };
const typeErrorRun = { output: "error: [QNT404] Name 'foo' not found", timedOut: false };
const timedOutRun = { output: "", timedOut: true };

const scopes = [
  { name: "alpha", reaches: ["reachA", "reachB"] },
  { name: "beta", reaches: ["reachA"] },
  { name: "gamma", reaches: [] },
];

describe("ランダム実行の到達確認の分類", () => {
  it("到達、未到達、実行の失敗を区別する", () => {
    expect(classifyRandomReach(reachedRun)).toBe("reached");
    expect(classifyRandomReach(unreachedRun)).toBe("unreached");
    expect(classifyRandomReach(typeErrorRun)).toBe("failed");
    expect(classifyRandomReach({ output: "", timedOut: false })).toBe("failed");
  });

  it("時間切れは、出力に到達の文言があっても実行の失敗とする", () => {
    expect(classifyRandomReach({ output: "[observed]", timedOut: true })).toBe("failed");
    expect(classifyRandomReach(timedOutRun)).toBe("failed");
  });
});

describe("ランダム実行の到達確認の判定", () => {
  it("到達したときは、検査範囲への割り当てに関わらず到達とする", () => {
    expect(judgeRandomReach("reachA", reachedRun, scopes)).toEqual({ ok: true, value: { kind: "reached" } });
    expect(judgeRandomReach("reachZ", reachedRun, scopes)).toEqual({ ok: true, value: { kind: "reached" } });
  });

  it("未到達で検査範囲に割り当てられているときは、割り当て先のすべての検査範囲を示して保留とする", () => {
    expect(judgeRandomReach("reachA", unreachedRun, scopes)).toEqual({ ok: true, value: { kind: "deferred", scopes: ["alpha", "beta"] } });
    expect(judgeRandomReach("reachB", unreachedRun, scopes)).toEqual({ ok: true, value: { kind: "deferred", scopes: ["alpha"] } });
  });

  it("未到達でどの検査範囲にも割り当てられていないときは、失敗とする", () => {
    expect(judgeRandomReach("reachZ", unreachedRun, scopes)).toEqual({ ok: false, error: { kind: "unassigned" } });
    expect(judgeRandomReach("reachA", unreachedRun, [])).toEqual({ ok: false, error: { kind: "unassigned" } });
  });

  it("実行自体の失敗は、検査範囲に割り当てられていても失敗とする", () => {
    expect(judgeRandomReach("reachA", typeErrorRun, scopes)).toEqual({ ok: false, error: { kind: "run-failed" } });
    expect(judgeRandomReach("reachA", timedOutRun, scopes)).toEqual({ ok: false, error: { kind: "run-failed" } });
  });
});
