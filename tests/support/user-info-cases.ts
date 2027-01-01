import type { Value } from "../../src/eval/eval.ts";
import { scopeSubsets } from "./oauth-scope-cases.ts";
import type { Case } from "./wire.ts";

const record = (fields: Readonly<Record<string, Value>>): Value => ({ kind: "record", fields });
const tag = (name: string, payload?: Value): Value => (payload === undefined ? { kind: "variant", tag: name } : { kind: "variant", tag: name, payload });
export const none = tag("None");
export const some = (v: Value): Value => tag("Some", v);

export const addressFields = ["formatted", "streetAddress", "locality", "region", "postalCode", "country"] as const;
export const postalAddress = (present: Readonly<Partial<Record<(typeof addressFields)[number], string>>>): Value =>
  record(Object.fromEntries(addressFields.map((field) => {
    const value = present[field];
    return [field, value === undefined ? none : some(value)];
  })));
export const accountEmail = (verified: boolean): Value => record({ address: "user@example.com", verified });
export const accountPhone = (verified: boolean): Value => record({ number: "+12025550101", verified });

export const fullValues = {
  name: "Demo User",
  givenName: "Demo",
  familyName: "User",
  middleName: "Sample",
  nickname: "nickname",
  preferredUsername: "demo",
  profile: "https://profile.example.com/demo",
  picture: "https://images.example.com/demo.png",
  website: "http://www.example.com/demo",
  gender: "unspecified",
  birthdate: "2000-01-01",
  zoneinfo: "Etc/UTC",
  locale: "en-US",
  updatedAt: 1_700_000_000,
  email: accountEmail(true),
  phone: accountPhone(false),
  address: postalAddress({
    formatted: "1 Example Street", streetAddress: "1 Example Street", locality: "Example City", region: "Example Region", postalCode: "00000", country: "Example Country",
  }),
} as const satisfies Readonly<Record<string, Value>>;

export type AttributeName = keyof typeof fullValues;

export const attributesWith = (present: Readonly<Partial<Record<AttributeName, Value>>>, account = "a1"): Value =>
  record({
    account,
    ...Object.fromEntries(Object.keys(fullValues).map((name) => {
      const value = Object.entries(present).find(([key]) => key === name)?.[1];
      return [name, value === undefined ? none : some(value)];
    })),
  });

export const fullAttributes = (account = "a1"): Value => attributesWith(fullValues, account);
export const emptyAttributes = (account = "a1"): Value => attributesWith({}, account);

export const accessTokenWith = (scopes: Value, account = "a1"): Value =>
  record({
    code: "k1", account, client: "c1", scopes, expiresAt: 100, state: tag("Active"),
    idToken: record({ issuer: "https://op.example", subject: account, audience: "c1", expiresAt: 100, issuedAt: 0, authTime: 0, nonce: none, acr: none }),
  });

const everyScope: Value = { kind: "set", items: ["Openid", "Profile", "Email", "Address", "Phone"].map((name) => tag(name)) };
const inquired = (attributes: Value, now = 0): Case => ({ fn: "userInfo", args: [some(accessTokenWith(everyScope)), now, attributes] });

// 乱数の入力では、トークンと属性の利用者が一致する入力と異なる入力の両方を十分に通らない
export const userInfoCases: readonly Case[] = [
  ...scopeSubsets.flatMap(({ scopes }): readonly Case[] =>
    [fullAttributes(), emptyAttributes()].map((attributes) => ({ fn: "userInfo", args: [some(accessTokenWith(scopes)), 0, some(attributes)] }))),
  inquired(some(fullAttributes("a2"))),
  inquired(some(emptyAttributes("a2"))),
  inquired(none),
  inquired(some(fullAttributes()), 100),
  inquired(some(fullAttributes("a2")), 100),
  { fn: "userInfo", args: [none, 0, some(fullAttributes())] },
  inquired(some(attributesWith({ address: postalAddress({ locality: "Example City" }) }))),
  inquired(some(attributesWith({ address: postalAddress({}) }))),
  inquired(some(attributesWith({ email: accountEmail(false), phone: accountPhone(true) }))),
];
