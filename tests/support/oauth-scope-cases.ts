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

const record = (fields: Readonly<Record<string, Value>>): Value => ({ kind: "record", fields });
const tag = (name: string, payload?: Value): Value => (payload === undefined ? { kind: "variant", tag: name } : { kind: "variant", tag: name, payload });
const none = tag("None");

const unregisteredScopeStart: Case = {
  fn: "startRequest",
  args: [
    record({
      browser: "b1", client: "c2", redirectUri: "https://client.example/callback/", prompt: "", maxAge: none, idTokenHint: none,
      codeChallenge: tag("Some", "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"), challengeMethod: "S256", nonce: none, clientState: none,
      responseType: "code", scope: "openid profile email", requestObject: tag("Absent"), malformed: false, document: none,
    }),
    record({ accounts: { kind: "set", items: [] }, session: { kind: "map", entries: [] }, consents: { kind: "set", items: [] } }),
    0,
    "k1",
    "h1",
    record({ pkce: tag("AllClients") }),
  ],
};

export const oauthScopeCases: readonly Case[] = [
  unregisteredScopeStart,
  ...scopeSubsets.map(({ scopes }): Case => ({ fn: "grantedScope", args: [scopes] })),
  ...scopeSubsets.map(({ value }): Case => ({ fn: "requestedScopes", args: [value] })),
  ...fuzzyScopeParams.map(([scope]): Case => ({ fn: "requestedScopes", args: [scope] })),
  ...scopeSubsets.map(({ value }): Case => ({ fn: "parseRegisteredScopes", args: [value] })),
  ...fuzzyScopeParams.map(([scope]): Case => ({ fn: "parseRegisteredScopes", args: [scope] })),
];
