import { describe, expect, it } from "vitest";
import { classifyRandomReach, judgeRandomReach, judgeScopeReach, resolveDeferredReach } from "../src/cli/reach.ts";
import type { ScopeReachRun } from "../src/cli/reach.ts";
import type { TlcOutcome } from "../src/cli/tlc.ts";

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

const stats = { generated: 10, distinct: 8, depth: 4 };
const runOf = (outcome: TlcOutcome, problems: readonly string[] = []): ScopeReachRun => ({ outcome, milliseconds: 5, problems });

describe("検査範囲の TLC による到達確認の判定", () => {
  it("到達だけを到達とし、全状態の探索で到達しなければ未到達とする", () => {
    expect(judgeScopeReach({ kind: "observed" })).toBe("reached");
    expect(judgeScopeReach({ kind: "unobserved", ...stats })).toBe("unreached");
  });

  it("時間切れ、エラー、違反、探索の完了だけでは、判定できていないとする", () => {
    expect(judgeScopeReach({ kind: "partial", ...stats })).toBe("undetermined");
    expect(judgeScopeReach({ kind: "error", message: "boom" })).toBe("undetermined");
    expect(judgeScopeReach({ kind: "violated", invariant: undefined })).toBe("undetermined");
    expect(judgeScopeReach({ kind: "exhausted", ...stats })).toBe("undetermined");
  });
});

describe("ランダム実行で未到達の到達確認の解決", () => {
  it("割り当てられた検査範囲を順に1つずつ実行し、検査範囲ごとの判定を返す", async () => {
    const order: string[] = [];
    const running = { now: 0, peak: 0 };
    const outcomes: Readonly<Record<string, TlcOutcome>> = {
      alpha: { kind: "observed" },
      beta: { kind: "unobserved", ...stats },
      gamma: { kind: "partial", ...stats },
    };
    const reports = await resolveDeferredReach(["alpha", "beta", "gamma"], async (scope) => {
      running.now += 1;
      running.peak = Math.max(running.peak, running.now);
      order.push(scope);
      await new Promise((resolve) => setTimeout(resolve, 5));
      running.now -= 1;
      return { ok: true, value: runOf(outcomes[scope] ?? { kind: "error", message: "unknown" }) };
    });
    expect(order).toEqual(["alpha", "beta", "gamma"]);
    expect(running.peak).toBe(1);
    expect(reports.map((r) => (r.kind === "judged" ? [r.scope, r.verdict] : [r.scope, r.kind]))).toEqual([
      ["alpha", "reached"],
      ["beta", "unreached"],
      ["gamma", "undetermined"],
    ]);
  });

  it("実行できなかった検査範囲は、理由を添えて実行できなかったものとして返し、残りの検査範囲も実行する", async () => {
    const reports = await resolveDeferredReach(["alpha", "beta"], async (scope) =>
      scope === "alpha" ? { ok: false, error: "他の検査が終わらないため、検査を開始しません" } : { ok: true, value: runOf({ kind: "observed" }) });
    expect(reports).toEqual([
      { kind: "not-run", scope: "alpha", message: "他の検査が終わらないため、検査を開始しません" },
      { kind: "judged", scope: "beta", verdict: "reached", run: runOf({ kind: "observed" }) },
    ]);
  });

  it("後片付けの問題は、判定と一緒に返す", async () => {
    const reports = await resolveDeferredReach(["alpha"], async () => ({ ok: true, value: runOf({ kind: "observed" }, ["検査のプロセスが残っている可能性があります"]) }));
    expect(reports[0]).toMatchObject({ kind: "judged", verdict: "reached", run: { problems: ["検査のプロセスが残っている可能性があります"] } });
  });

  it("検査範囲が無ければ何も実行しない", async () => {
    expect(await resolveDeferredReach([], async () => ({ ok: false, error: "呼ばれてはいけません" }))).toEqual([]);
  });
});
