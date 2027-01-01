import type { Value } from "../../src/eval/eval.ts";
import type { Module } from "../../src/ir/ir.ts";
import { Ty } from "../../src/ir/ir.ts";
import { Ident, TypeName } from "../../src/ir/name.ts";
import type { Case } from "./wire.ts";

const none: Value = { kind: "variant", tag: "None" };

const codeAuthenticatedAt = (authTime: number): Value => ({
  kind: "record",
  fields: {
    account: "a1", client: "c1", source: { kind: "variant", tag: "Preregistered" }, redirectUri: "https://client.example/callback", codeChallenge: none, nonce: none,
    scopes: { kind: "set", items: [{ kind: "variant", tag: "Openid" }] }, authTime, expiresAt: 100, state: { kind: "variant", tag: "Issued" },
  },
});

export const authenticationTimes = [0, 1, 2] as const;

export const authenticationContextCases: readonly Case[] = [
  ...authenticationTimes.map((authTime): Case => ({ fn: "idTokenClaimsOf", args: [codeAuthenticatedAt(authTime), 2] })),
  { fn: "providerMetadata", args: [] },
];

export const withoutAuthenticationContext = (m: Module): Module => {
  const name = Ident.parse("authenticationContext");
  const type = TypeName.parse("AuthenticationContext");
  if (!name.ok || !type.ok) throw new Error("名前として使えません");
  return { ...m, consts: m.consts.map((c) => (c.name === name.value ? { ...c, value: { kind: "none", inner: Ty.named(type.value) } } : c)) };
};
