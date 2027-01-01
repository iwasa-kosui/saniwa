import type { Value } from "../../src/eval/eval.ts";
import type { Case } from "./wire.ts";

const scopeWords = [["Openid", "openid"], ["Profile", "profile"], ["Email", "email"], ["Address", "address"], ["Phone", "phone"]] as const;
type Member = (typeof scopeWords)[number][0];

const setOf = (members: readonly Member[]): Value => ({ kind: "set", items: members.map((tag): Value => ({ kind: "variant", tag })) });

export const scopeSubsets = Array.from({ length: 2 ** scopeWords.length }, (_, bits) => scopeWords.filter((_, i) => (bits & (1 << i)) !== 0))
  .map((subset) => ({ scopes: setOf(subset.map(([member]) => member)), value: subset.map(([, word]) => word).join(" ") }));

export const fuzzyScopeParams: readonly (readonly [string, readonly Member[]])[] = [
  ["", []],
  [" ", []],
  ["    ", []],
  [" openid", ["Openid"]],
  ["openid ", ["Openid"]],
  ["  openid   profile  ", ["Openid", "Profile"]],
  ["openid openid", ["Openid"]],
  ["OpenID", []],
  ["openid2", []],
  ["phone address email profile openid", ["Openid", "Profile", "Email", "Address", "Phone"]],
  ["unknown openid offline_access email", ["Openid", "Email"]],
  ['"openid"', []],
  ['openid "email" profile', ["Openid", "Profile"]],
];

export const oauthScopeCases: readonly Case[] = [
  ...scopeSubsets.map(({ scopes }): Case => ({ fn: "grantedScope", args: [scopes] })),
  ...scopeSubsets.map(({ value }): Case => ({ fn: "requestedScopes", args: [value] })),
  ...fuzzyScopeParams.map(([scope]): Case => ({ fn: "requestedScopes", args: [scope] })),
];
