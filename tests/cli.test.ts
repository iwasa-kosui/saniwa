import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseOnly, validateOnly } from "../src/cli/check.ts";
import {
  guardSignals,
  ownedProcesses,
  parseProcessTable,
  runGrouped,
  signalGroup,
  signalProcess,
} from "../src/cli/process.ts";
import { outcomeOf, findTlcTmpLeftovers, makeRunTmp, removeRunTmp, stopTargets } from "../src/cli/tlc.ts";

const exhaustedStats = "162 states generated, 97 distinct states found, 0 states left on queue.\nThe depth of the complete state graph search is 7.";
const progress = "Progress(3) at 2026-12-30 01:39:10: 44,269,719 states generated (8,439,308 s/min), 5,584,834 distinct states found (1,064,778 ds/min), 5,581,047 states left on queue.";

describe("TLC の出力の判定の順序", () => {
  it("時間切れでも、違反の出力があれば違反とする", () => {
    const out = `${progress}\nError: Invariant q_inv is violated.\n[violation] Found an issue`;
    expect(outcomeOf(out, true)).toEqual({ kind: "violated", invariant: "q_inv" });
  });

  it("TLC 自身の違反の行だけでも違反とする", () => {
    expect(outcomeOf("Error: Invariant q_inv is violated.\nError: The behavior up to this point is:", false)).toEqual({ kind: "violated", invariant: "q_inv" });
    expect(outcomeOf("Error: Invariant q_inv is violated.", true)).toEqual({ kind: "violated", invariant: "q_inv" });
  });

  it("時間切れでも、到達の出力があれば到達とする", () => {
    expect(outcomeOf(`${progress}\n[observed] Observed reachA, which stopped the run (1ms).`, true)).toEqual({ kind: "observed" });
  });

  it("到達確認の検査で TLC が出す違反の行は、違反ではなく到達とする", () => {
    const out = "Error: Invariant q_noObservation0 is violated.\nError: The behavior up to this point is:\n[observed] Observed reachA";
    expect(outcomeOf(out, false)).toEqual({ kind: "observed" });
    expect(outcomeOf("Error: Invariant q_noObservation0 is violated.", true)).toEqual({ kind: "observed" });
  });

  it("時間切れでも、成立の出力があれば成立とする", () => {
    expect(outcomeOf(`${progress}\n${exhaustedStats}\n[ok] No violation found`, true)).toEqual({ kind: "exhausted", generated: 162, distinct: 97, depth: 7 });
  });

  it("時間切れでも、到達しないことを全状態の探索で確認した出力があれば到達せずとする", () => {
    expect(outcomeOf(`${exhaustedStats}\n[warning] No reachable state satisfies reachA.`, true)).toEqual({ kind: "unobserved", generated: 162, distinct: 97, depth: 7 });
  });

  it("どの結果も無く時間切れのときだけ、途中までの結果とする", () => {
    expect(outcomeOf(progress, true)).toEqual({ kind: "partial", generated: 44269719, distinct: 5584834, depth: 2 });
    expect(outcomeOf("", true).kind).toBe("error");
  });

  it("どの結果も無く時間切れでもないときは、出力の末尾をエラーとする", () => {
    expect(outcomeOf("something broke", false)).toEqual({ kind: "error", message: "something broke" });
  });
});

const table = parseProcessTable(
  [
    "  100     1   100 node main.ts check",
    "  101   100   101 node quint verify a.qnt",
    "  102   101   101 java -Xmx4096m -jar apalache.jar server",
    "  103   102   101 java -cp tla2tools tlc2.TLC",
    "  300     1   101 java -cp tla2tools tlc2.TLC",
    "  400     1   400 java -cp tla2tools tlc2.TLC",
    "  401   400   400 java -jar apalache.jar server",
    "  500     1   500 node unrelated.js",
    "  501   500   500 java -cp tla2tools tlc2.TLC",
    "garbage line",
  ].join("\n"),
);

describe("プロセスの一覧", () => {
  it("pid、親、プロセスグループ、コマンドを読む", () => {
    expect(table).toHaveLength(9);
    expect(table[2]).toEqual({ pid: 102, ppid: 101, pgid: 101, command: "java -Xmx4096m -jar apalache.jar server" });
  });

  it("自分の子孫と、自分が起動したプロセスグループの構成員だけを自分のものとする", () => {
    const owned = ownedProcesses(table, { root: 100, groups: [101] }).map((p) => p.pid).sort();
    expect(owned).toEqual([101, 102, 103, 300]);
  });

  it("プロセスグループを指定しなければ、子孫だけを自分のものとする", () => {
    const owned = ownedProcesses(table, { root: 100, groups: [] }).map((p) => p.pid).sort();
    expect(owned).toEqual([101, 102, 103]);
  });

  it("同じ PC の別の作業の検査プロセスは、止める対象にしない", () => {
    const targets = stopTargets(table, { root: 100, groups: [101] }).map((p) => p.pid).sort();
    expect(targets).toEqual([102, 103, 300]);
    expect(targets).not.toContain(400);
    expect(targets).not.toContain(401);
    expect(targets).not.toContain(501);
  });
});

describe("シグナルの送信", () => {
  it("存在しないプロセスとグループへの送信は、例外を投げずに終了済みとして返す", () => {
    expect(signalProcess(2 ** 22 - 3, "SIGKILL")).toEqual({ ok: true, value: "gone" });
    expect(signalGroup(2 ** 22 - 3, "SIGKILL")).toEqual({ ok: true, value: "gone" });
  });

  it("終了した子へ送信しても例外を投げない", async () => {
    const run = await runGrouped("true", [], { timeoutMs: 5000 });
    expect(run.status).toBe(0);
    expect(() => signalGroup(2 ** 22 - 4, "SIGTERM")).not.toThrow();
  });
});

describe("中断と終了のシグナル", () => {
  it("SIGINT と SIGTERM で、子を止めてから終了コードを渡して終了する", () => {
    const target = new EventEmitter();
    const calls: string[] = [];
    const dispose = guardSignals(target, () => calls.push("stop"), (code) => calls.push(`exit ${code}`));
    target.emit("SIGINT");
    target.emit("SIGTERM");
    expect(calls).toEqual(["stop", "exit 130", "stop", "exit 143"]);
    dispose();
  });

  it("実行が終わったらハンドラーを外す", () => {
    const target = new EventEmitter();
    const dispose = guardSignals(target, () => undefined, () => undefined);
    expect(target.listenerCount("SIGINT")).toBe(1);
    expect(target.listenerCount("SIGTERM")).toBe(1);
    dispose();
    expect(target.listenerCount("SIGINT")).toBe(0);
    expect(target.listenerCount("SIGTERM")).toBe(0);
  });
});

const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const waitUntilGone = async (pid: number): Promise<boolean> => {
  for (let i = 0; i < 40; i += 1) {
    if (!alive(pid)) return true;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return false;
};

describe("プロセスグループでの実行", () => {
  it("時間切れでは、子孫も含めてプロセスグループごと止める", async () => {
    const run = await runGrouped("sh", ["-c", "sleep 60 & echo $!; sleep 60"], { timeoutMs: 600 });
    expect(run.timedOut).toBe(true);
    const grandchild = Number.parseInt(run.output.trim(), 10);
    expect(Number.isInteger(grandchild)).toBe(true);
    expect(await waitUntilGone(grandchild)).toBe(true);
  });

  it("正常に終了した後に残った同じグループのプロセスも止める", async () => {
    const run = await runGrouped("sh", ["-c", "sleep 60 & echo $!"], { timeoutMs: 5000 });
    expect(run.timedOut).toBe(false);
    const orphan = Number.parseInt(run.output.trim(), 10);
    expect(await waitUntilGone(orphan)).toBe(true);
  });

  it("標準出力と標準エラーと終了状態を返す", async () => {
    const run = await runGrouped("sh", ["-c", "echo out; echo err 1>&2; exit 3"], { timeoutMs: 5000 });
    expect(run.status).toBe(3);
    expect(run.output).toContain("out");
    expect(run.output).toContain("err");
  });

  it("環境変数を子に渡す", async () => {
    const run = await runGrouped("sh", ["-c", "echo $SANIWA_PROBE"], { timeoutMs: 5000, env: { ...process.env, SANIWA_PROBE: "visible" } });
    expect(run.output.trim()).toBe("visible");
  });
});

describe("TLC の一時フォルダ", () => {
  const sandbox = (): string => fs.mkdtempSync(path.join(os.tmpdir(), "saniwa-test-"));

  it("実行ごとの専用のフォルダを作り、そのフォルダだけを消す", () => {
    const root = sandbox();
    try {
      const first = makeRunTmp(root);
      const second = makeRunTmp(root);
      expect(first.ok && second.ok).toBe(true);
      if (!first.ok || !second.ok) return;
      expect(path.dirname(first.value)).toBe(root);
      expect(first.value).not.toBe(second.value);
      fs.writeFileSync(path.join(first.value, "state"), "x");
      expect(removeRunTmp(root, first.value).ok).toBe(true);
      expect(fs.existsSync(first.value)).toBe(false);
      expect(fs.existsSync(second.value)).toBe(true);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it("専用のフォルダの外は消さない", () => {
    const root = sandbox();
    const other = sandbox();
    try {
      expect(removeRunTmp(root, other).ok).toBe(false);
      expect(removeRunTmp(root, root).ok).toBe(false);
      expect(fs.existsSync(other)).toBe(true);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
      fs.rmSync(other, { recursive: true, force: true });
    }
  });

  it("一時フォルダに残った quint-tlc-* を、消さずにパスと大きさで報告する", () => {
    const root = sandbox();
    try {
      fs.mkdirSync(path.join(root, "quint-tlc-aaaaaa", "states"), { recursive: true });
      fs.writeFileSync(path.join(root, "quint-tlc-aaaaaa", "states", "s1"), "x".repeat(1000));
      fs.writeFileSync(path.join(root, "quint-tlc-aaaaaa", "model.tla"), "y".repeat(24));
      fs.mkdirSync(path.join(root, "other-dir"));
      fs.writeFileSync(path.join(root, "other-dir", "keep"), "z");
      const found = findTlcTmpLeftovers(root);
      expect(found).toEqual([{ path: path.join(root, "quint-tlc-aaaaaa"), bytes: 1024 }]);
      expect(fs.existsSync(path.join(root, "quint-tlc-aaaaaa", "model.tla"))).toBe(true);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("--only の検証", () => {
  const known = ["reachA", "skipMaxAge"];

  it("到達確認と変異の名前を受け付ける", () => {
    expect(validateOnly("reachA", known)).toEqual({ ok: true, value: "reachA" });
    expect(validateOnly("skipMaxAge", known)).toEqual({ ok: true, value: "skipMaxAge" });
    expect(validateOnly(undefined, known)).toEqual({ ok: true, value: undefined });
  });

  it("どれにも一致しない名前は、候補を示して拒否する", () => {
    const r = validateOnly("reachMissing", known);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toContain("reachMissing");
      expect(r.error).toContain("reachA");
      expect(r.error).toContain("skipMaxAge");
    }
  });
});

describe("--only の引数の読み取り", () => {
  it("指定が無ければ絞り込まない", () => {
    expect(parseOnly(["check"])).toEqual({ ok: true, value: undefined });
  });

  it("名前を読む", () => {
    expect(parseOnly(["check", "--only", "reachA"])).toEqual({ ok: true, value: "reachA" });
  });

  it("名前が無い指定は、何も絞り込まずに成功させず、拒否する", () => {
    expect(parseOnly(["check", "--only"]).ok).toBe(false);
    expect(parseOnly(["check", "--only", "--mutants"]).ok).toBe(false);
  });
});
