import { createHash } from "node:crypto";

export const seedOf = (use: "differential" | "operation", name: string): number =>
  createHash("sha256").update(`${use}:${name}`).digest().readUInt32BE(0);
