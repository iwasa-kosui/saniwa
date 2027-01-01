import type { Value } from "../../src/eval/eval.ts";
import type { Module } from "../../src/ir/ir.ts";
import { Ty } from "../../src/ir/ir.ts";
import { Ident, TypeName } from "../../src/ir/name.ts";
import type { Case } from "./wire.ts";

const none: Value = { kind: "variant", tag: "None" };

const issuedCode: Value = {
  kind: "record",
  fields: {
    account: "a1", client: "c1", redirectUri: "https://client.example/callback", codeChallenge: none, nonce: none,
    scopes: { kind: "set", items: [{ kind: "variant", tag: "Openid" }] }, authTime: 0, expiresAt: 100, state: { kind: "variant", tag: "Issued" },
  },
};

export const authenticationContextCases: readonly Case[] = [
  { fn: "idTokenClaimsOf", args: [issuedCode, 0] },
  { fn: "providerMetadata", args: [] },
];

export const withoutAuthenticationContext = (m: Module): Module => {
  const name = Ident.parse("authenticationContext");
  const type = TypeName.parse("AcrValue");
  if (!name.ok || !type.ok) throw new Error("名前として使えません");
  return { ...m, consts: m.consts.map((c) => (c.name === name.value ? { ...c, value: { kind: "none", inner: Ty.named(type.value) } } : c)) };
};
