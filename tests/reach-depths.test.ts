import { describe, expect, it } from "vitest";
import { reachDepths, reachesWithoutDepth, sessionModule } from "../models/session/index.ts";

describe("到達確認の深さ", () => {
  const names = sessionModule.reaches.map((r) => r.name as string);

  it("すべての到達確認が、深さを持つか、深さを持たない理由の一覧に載るかのどちらか1つである", () => {
    const withDepth = Object.keys(reachDepths);
    const without = [...reachesWithoutDepth];
    expect(names.filter((n) => withDepth.includes(n) === without.includes(n))).toEqual([]);
  });

  it("深さの一覧にも、深さを持たない一覧にも、存在しない到達確認を載せない", () => {
    expect(Object.keys(reachDepths).filter((n) => !names.includes(n))).toEqual([]);
    expect(reachesWithoutDepth.filter((n) => !names.includes(n))).toEqual([]);
  });

  it("深さは1以上の整数である", () => {
    for (const [name, depth] of Object.entries(reachDepths)) {
      expect(Number.isInteger(depth) && depth >= 1, name).toBe(true);
    }
  });

  it("redirect_uri の照合の到達確認2件は、深さを持つ", () => {
    expect(reachDepths["reachCustomScheme"]).toBeGreaterThanOrEqual(1);
    expect(reachDepths["reachLoopbackPortExchange"]).toBeGreaterThanOrEqual(1);
  });
});
