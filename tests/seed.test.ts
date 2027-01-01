import { describe, expect, it } from "vitest";
import { sessionModule } from "../models/session/index.ts";
import { casesOf } from "./support/wire.ts";

describe("差分テストの乱数の種", () => {
  it("関数を1つ加えても、ほかの関数の入力は変わらない", () => {
    const existing = ["redirectMatches", "notExpired"];
    const extended = casesOf(sessionModule, ["verifierMatches", ...existing], 20);
    expect(extended.filter((c) => existing.includes(c.fn))).toEqual(casesOf(sessionModule, existing, 20));
  });
});
