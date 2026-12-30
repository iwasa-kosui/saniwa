import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { spawn, spawnSync } from "node:child_process";
import { parseConeMode, parseOnly, selectChecks, tlcOnlyConflict } from "../src/cli/check.ts";
import {
  guardSignals,
  ownedProcesses,
  parseProcessTable,
  readProcessTable,
  runGrouped,
  signalGroup,
  signalProcess,
} from "../src/cli/process.ts";
import type { ProcessReader, ProcessRow } from "../src/cli/process.ts";
import { Result } from "../src/result.ts";
import {
  checkerProcesses,
  outcomeOf,
  findTlcTmpLeftovers,
  makeRunTmp,
  removeRunTmp,
  stopLeftovers,
  stopTargets,
  waitUntilIdle,
} from "../src/cli/tlc.ts";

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
  it("SIGINT と SIGTERM と SIGHUP で、子を止めてから終了コードを渡して終了する", () => {
    const target = new EventEmitter();
    const calls: string[] = [];
    const dispose = guardSignals(target, () => calls.push("stop"), (code) => calls.push(`exit ${code}`));
    target.emit("SIGINT");
    target.emit("SIGTERM");
    target.emit("SIGHUP");
    expect(calls).toEqual(["stop", "exit 130", "stop", "exit 143", "stop", "exit 129"]);
    dispose();
  });

  it("実行が終わったらハンドラーを外す", () => {
    const target = new EventEmitter();
    const dispose = guardSignals(target, () => undefined, () => undefined);
    expect(target.listenerCount("SIGINT")).toBe(1);
    expect(target.listenerCount("SIGTERM")).toBe(1);
    expect(target.listenerCount("SIGHUP")).toBe(1);
    dispose();
    expect(target.listenerCount("SIGINT")).toBe(0);
    expect(target.listenerCount("SIGTERM")).toBe(0);
    expect(target.listenerCount("SIGHUP")).toBe(0);
  });
});

// 終了したが親が回収していないプロセス (ゾンビ) は、動いていないので数えない
const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
  } catch {
    return false;
  }
  const state = spawnSync("ps", ["-o", "stat=", "-p", String(pid)], { encoding: "utf8" });
  return state.status === 0 && !state.stdout.trim().startsWith("Z");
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

describe("--only による検査の選択", () => {
  const reaches = ["reachA", "reachB"];
  const mutants = ["skipMaxAge", "skipOther"];
  const off = { verifyReach: false, mutants: false };
  const withMutants = { verifyReach: false, mutants: true };

  it("--only が無ければ、有効な検査の種類のすべてを選ぶ", () => {
    expect(selectChecks(undefined, off, reaches, mutants)).toEqual({ ok: true, value: { reaches, mutants: [] } });
    expect(selectChecks(undefined, withMutants, reaches, mutants)).toEqual({ ok: true, value: { reaches, mutants } });
  });

  it("到達確認の名前は、到達確認だけを選ぶ", () => {
    expect(selectChecks("reachA", off, reaches, mutants)).toEqual({ ok: true, value: { reaches: ["reachA"], mutants: [] } });
    expect(selectChecks("reachA", { verifyReach: true, mutants: false }, reaches, mutants)).toEqual({
      ok: true,
      value: { reaches: ["reachA"], mutants: [] },
    });
  });

  it("変異の名前は、変異の検査が有効なときだけ受け付け、その変異だけを選ぶ", () => {
    expect(selectChecks("skipMaxAge", withMutants, reaches, mutants)).toEqual({
      ok: true,
      value: { reaches: [], mutants: ["skipMaxAge"] },
    });
  });

  it("変異の検査が有効でないときの変異の名前は、何も検査せずに成功させず、拒否する", () => {
    const r = selectChecks("skipMaxAge", off, reaches, mutants);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toContain("skipMaxAge");
      expect(r.error).toContain("--mutants");
    }
    expect(selectChecks("skipMaxAge", { verifyReach: true, mutants: false }, reaches, mutants).ok).toBe(false);
  });

  it("変異の検査が有効なときの到達確認の名前は、変異を1つも実行しないため拒否する", () => {
    const r = selectChecks("reachA", withMutants, reaches, mutants);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("変異");
  });

  it("到達確認の検証が有効なときの変異の名前は、到達確認を1つも実行しないため拒否する", () => {
    expect(selectChecks("skipMaxAge", { verifyReach: true, mutants: true }, reaches, mutants).ok).toBe(false);
  });

  it("どれにも一致しない名前は、有効な検査の種類の候補を示して拒否する", () => {
    const r = selectChecks("reachMissing", withMutants, reaches, mutants);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toContain("reachMissing");
      expect(r.error).toContain("reachA");
      expect(r.error).toContain("skipMaxAge");
    }
    const narrow = selectChecks("reachMissing", off, reaches, mutants);
    expect(narrow.ok).toBe(false);
    if (!narrow.ok) expect(narrow.error).not.toContain("skipMaxAge");
  });
});

describe("--tlc と --only の併用", () => {
  it("--only を --tlc と一緒に指定したら拒否する", () => {
    const r = tlcOnlyConflict(["check", "--tlc", "--only", "reachA"]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("--scope");
    expect(tlcOnlyConflict(["check", "--tlc", "--only"]).ok).toBe(false);
  });

  it("--only が無いか、--tlc が無ければ拒否しない", () => {
    expect(tlcOnlyConflict(["check", "--tlc", "--scope", "maxAge"]).ok).toBe(true);
    expect(tlcOnlyConflict(["check", "--only", "reachA"]).ok).toBe(true);
  });
});

const main = path.join(import.meta.dirname, "..", "src", "cli", "main.ts");

describe("check コマンドの終了コード", () => {
  const exitOf = (...args: readonly string[]) => spawnSync("node", [main, "check", ...args], { encoding: "utf8", timeout: 60_000 });

  it("変異の検査を有効にせずに変異の名前を指定したら、終了コード 2 で失敗にする", () => {
    const r = exitOf("--only", "skipMaxAge");
    expect(r.status).toBe(2);
    expect(`${r.stdout}${r.stderr}`).toContain("skipMaxAge");
  });

  it("到達確認の名前と --mutants を指定したら、終了コード 2 で失敗にする", () => {
    expect(exitOf("--only", "reachMaxAge", "--mutants").status).toBe(2);
    expect(exitOf("--only", "reachMaxAge", "--mutants-verify").status).toBe(2);
  });

  it("--tlc と --only を指定したら、検査を始めず終了コード 2 で失敗にする", () => {
    const r = exitOf("--tlc", "--only", "reachMaxAge");
    expect(r.status).toBe(2);
    expect(`${r.stdout}${r.stderr}`).toContain("--scope");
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


describe("プロセスの一覧の読み取り", () => {
  it("一覧が大きくても、取得に失敗しない", () => {
    const rows = 200_000;
    const source = { command: "sh", args: ["-c", `yes '1 1 1 java tlc2.TLC' | head -n ${rows}`] };
    const r = readProcessTable(source);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toHaveLength(rows);
  });

  it("コマンドが失敗したら、理由を添えて失敗にする", () => {
    const failed = readProcessTable({ command: "sh", args: ["-c", "echo broken 1>&2; exit 3"] });
    expect(failed.ok).toBe(false);
    if (!failed.ok) expect(failed.error).toContain("プロセスの一覧");
    expect(readProcessTable({ command: "saniwa-no-such-command", args: [] }).ok).toBe(false);
  });
});

describe("他の検査の確認と後片付けでの一覧の取得の失敗", () => {
  const unreadable: ProcessReader = () => Result.err("ps が失敗しました");
  const readable = (...rows: readonly ProcessRow[]): ProcessReader => () => Result.ok(rows);

  it("一覧を読めなければ、他の検査が無いとみなさず、失敗を返す", () => {
    const r = checkerProcesses(unreadable);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("ps が失敗しました");
  });

  it("一覧を読めたら、検査のプロセスの pid を返す", () => {
    const rows = parseProcessTable("  7   1   7 java -cp tla2tools tlc2.TLC\n  8   1   8 node other.js");
    expect(checkerProcesses(readable(...rows))).toEqual({ ok: true, value: [7] });
  });

  it("一覧を読めなければ、待たずに、検査を始めない理由を返す", async () => {
    const lines: string[] = [];
    const r = await waitUntilIdle(0, (line) => lines.push(line), unreadable);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toContain("検査を開始しません");
      expect(r.error).toContain("ps が失敗しました");
    }
    expect(lines).toEqual([]);
  });

  it("他の検査が無ければ、すぐに成功する", async () => {
    expect(await waitUntilIdle(0, () => undefined, readable())).toEqual({ ok: true, value: undefined });
  });

  it("後片付けで一覧を読めなければ、検査が残った可能性を示して失敗を返す", async () => {
    const r = await stopLeftovers([], unreadable);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toContain("残っている可能性");
      expect(r.error).toContain("ps が失敗しました");
    }
  });

  it("止めた後の再確認で一覧を読めなければ、検査が残った可能性を示して失敗を返す", async () => {
    const gone = 2 ** 22 - 5;
    const rows = parseProcessTable(`  ${gone}   ${process.pid}   ${gone} java -cp tla2tools tlc2.TLC`);
    const reads = [readable(...rows), unreadable];
    const read = () => (reads.shift() ?? unreadable)();
    const r = await stopLeftovers([], read);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("残っている可能性");
  });

  it("残った検査が無ければ、成功する", async () => {
    expect(await stopLeftovers([], readable())).toEqual({ ok: true, value: undefined });
  });
});

describe("端末を閉じたときの検査のプロセス", () => {
  const fixture = path.join(import.meta.dirname, "fixtures", "hangup-run.ts");

  it("SIGHUP を受けたら、子のプロセスグループを止めて終了コード 129 で終了する", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "saniwa-hup-"));
    const pidFile = path.join(dir, "child.pid");
    try {
      const runner = spawn("node", [fixture, pidFile], { stdio: "ignore" });
      const exited = new Promise<number | null>((resolve) => runner.on("exit", (code) => resolve(code)));
      const childPid = await new Promise<number>((resolve, reject) => {
        const started = Date.now();
        const poll = setInterval(() => {
          const text = fs.existsSync(pidFile) ? fs.readFileSync(pidFile, "utf8").trim() : "";
          const pid = Number.parseInt(text, 10);
          if (Number.isInteger(pid)) {
            clearInterval(poll);
            resolve(pid);
          } else if (Date.now() - started > 20_000) {
            clearInterval(poll);
            reject(new Error("子のプロセスが起動しません"));
          }
        }, 50);
      });
      expect(alive(childPid)).toBe(true);
      runner.kill("SIGHUP");
      expect(await exited).toBe(129);
      expect(await waitUntilGone(childPid)).toBe(true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("縮約の指定", () => {
  it("指定がなければ縮約したモデルを検査する", () => {
    expect(parseConeMode(["check", "--tlc"])).toEqual({ ok: true, value: "reduced" });
    expect(parseConeMode(["check"])).toEqual({ ok: true, value: "reduced" });
  });

  it("--compare-cone は縮約の前後を比較し、--no-cone は縮約しない", () => {
    expect(parseConeMode(["check", "--tlc", "--compare-cone"])).toEqual({ ok: true, value: "compare" });
    expect(parseConeMode(["check", "--tlc", "--no-cone"])).toEqual({ ok: true, value: "full" });
  });

  it("両方の指定と、--tlc の無い指定を拒否する", () => {
    expect(parseConeMode(["check", "--tlc", "--compare-cone", "--no-cone"]).ok).toBe(false);
    expect(parseConeMode(["check", "--compare-cone"]).ok).toBe(false);
    expect(parseConeMode(["check", "--no-cone"]).ok).toBe(false);
  });
});
