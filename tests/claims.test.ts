import { describe, expect, it } from "vitest";
import { idTokenClaimTable } from "../models/session/claims.ts";
import { sessionModule } from "../models/session/index.ts";
import { evaluateFn, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import { withoutAuthenticationContext } from "./support/authentication-context.ts";
import { scopeSubsets } from "./support/oauth-scope-cases.ts";
import {
  accessTokenWith, accountEmail, accountPhone, attributesWith, emptyAttributes, fullAttributes, fullValues, none, postalAddress, some,
} from "./support/user-info-cases.ts";
import type { AttributeName } from "./support/user-info-cases.ts";

const profile = [
  "name", "family_name", "given_name", "middle_name", "nickname", "preferred_username", "profile", "picture", "website", "gender", "birthdate", "zoneinfo", "locale", "updated_at",
];
const standard: Readonly<Record<string, readonly string[]>> = {
  Openid: [],
  Profile: profile,
  Email: ["email", "email_verified"],
  Address: ["address"],
  Phone: ["phone_number", "phone_number_verified"],
};
const tag = (name: string, payload?: Value): Value => (payload === undefined ? { kind: "variant", tag: name } : { kind: "variant", tag: name, payload });
const run = (fn: string, ...args: readonly Value[]): Value => {
  const r = evaluateFn(sessionModule, referenceExterns, fn, args);
  if (!r.ok) throw new Error(r.error.message);
  return r.value;
};
const fieldOf = (v: Value, name: string): Value => {
  const found = typeof v === "object" && "kind" in v && v.kind === "record" ? v.fields[name] : undefined;
  if (found === undefined) throw new Error(`フィールド ${name} がありません: ${key(v)}`);
  return found;
};
const itemsOf = (v: Value): readonly Value[] => {
  if (typeof v !== "object" || !("kind" in v) || v.kind !== "set") throw new Error(`集合ではありません: ${key(v)}`);
  return v.items;
};
const entriesOf = (v: Value): ReadonlyMap<Value, Value> => {
  if (typeof v !== "object" || !("kind" in v) || v.kind !== "map") throw new Error(`対応表ではありません: ${key(v)}`);
  return new Map(v.entries);
};
const everyScope: Value = { kind: "set", items: Object.keys(standard).map((name) => tag(name)) };
const inquire = (attributes: Value, scopes: Value = everyScope): Value => run("userInfo", some(accessTokenWith(scopes)), 0, attributes);
const releasedTo = (attributes: Value, scopes: Value = everyScope): ReadonlyMap<Value, Value> => {
  const result = inquire(some(attributes), scopes);
  if (typeof result !== "object" || !("kind" in result) || result.kind !== "variant" || result.tag !== "Ok" || result.payload === undefined) throw new Error(key(result));
  return entriesOf(fieldOf(result.payload, "claims"));
};
const namesOf = (claims: ReadonlyMap<Value, Value>) => [...claims.keys()].map(String).toSorted();
const rejected = (error: Value): string => key(tag("Err", error));
const invalidToken = rejected(tag("Rejected", tag("InvalidToken")));

describe("UserInfo で返すクレーム", () => {
  it("32通りの scope で、属性がすべてあれば標準が対応づけたクレームを返し、無ければ返さない", () => {
    expect(scopeSubsets).toHaveLength(32);
    for (const { scopes, value } of scopeSubsets) {
      const expected = itemsOf(scopes).flatMap((scope) => (typeof scope === "object" && "kind" in scope && scope.kind === "variant" ? standard[scope.tag] ?? [] : []));
      expect(namesOf(releasedTo(fullAttributes(), scopes)), value).toEqual(expected.toSorted());
      expect(namesOf(releasedTo(emptyAttributes(), scopes)), value).toEqual([]);
    }
  });

  const attributeOf: readonly (readonly [string, AttributeName, readonly string[]])[] = [
    ["name", "name", ["name"]],
    ["family_name", "familyName", ["family_name"]],
    ["given_name", "givenName", ["given_name"]],
    ["middle_name", "middleName", ["middle_name"]],
    ["nickname", "nickname", ["nickname"]],
    ["preferred_username", "preferredUsername", ["preferred_username"]],
    ["profile", "profile", ["profile"]],
    ["picture", "picture", ["picture"]],
    ["website", "website", ["website"]],
    ["gender", "gender", ["gender"]],
    ["birthdate", "birthdate", ["birthdate"]],
    ["zoneinfo", "zoneinfo", ["zoneinfo"]],
    ["locale", "locale", ["locale"]],
    ["updated_at", "updatedAt", ["updated_at"]],
    ["email", "email", ["email", "email_verified"]],
    ["email_verified", "email", ["email", "email_verified"]],
    ["address", "address", ["address"]],
    ["phone_number", "phone", ["phone_number", "phone_number_verified"]],
    ["phone_number_verified", "phone", ["phone_number", "phone_number_verified"]],
  ];

  it.each(attributeOf)("%s の元の属性だけに値があれば、その属性のクレームだけを返す", (_claim, attribute, expected) => {
    expect(namesOf(releasedTo(attributesWith({ [attribute]: fullValues[attribute] })))).toEqual(expected.toSorted());
  });

  it("値の型ごとの構成子と値を返す", () => {
    const claims = releasedTo(fullAttributes());
    expect(["name", "email", "phone_number", "birthdate", "zoneinfo", "locale", "website", "email_verified", "phone_number_verified", "updated_at"].map((name) => claims.get(name))).toEqual([
      tag("Text", "Demo User"), tag("Email", "user@example.com"), tag("Phone", "+12025550101"), tag("Date", "2000-01-01"), tag("Zone", "Etc/UTC"), tag("Language", "en-US"),
      tag("Link", "http://www.example.com/demo"), tag("Verified", true), tag("Verified", false), tag("Timestamp", 1_700_000_000),
    ]);
  });

  it("住所は、値のあるメンバーだけを JSON の名前で返す", () => {
    const claims = releasedTo(attributesWith({ address: postalAddress({ streetAddress: "1 Example Street", postalCode: "00000" }) }));
    const address = claims.get("address");
    expect(key(address ?? none)).toBe(key(tag("Address", { kind: "map", entries: [["street_address", "1 Example Street"], ["postal_code", "00000"]] })));
  });

  it("住所のメンバーがすべて無ければ、address を返さない", () => {
    expect(namesOf(releasedTo(attributesWith({ address: postalAddress({}) })))).toEqual([]);
  });

  it.each([true, false])("確認済みかどうかが %s のメールアドレスと電話番号は、その値を添えて返す", (verified) => {
    const claims = releasedTo(attributesWith({ email: accountEmail(verified), phone: accountPhone(verified) }));
    expect([claims.get("email_verified"), claims.get("phone_number_verified")]).toEqual([tag("Verified", verified), tag("Verified", verified)]);
    expect(namesOf(claims)).toEqual(["email", "email_verified", "phone_number", "phone_number_verified"]);
  });

  it("利用者がいなければ、invalid_token にする", () => {
    expect(key(inquire(none))).toBe(invalidToken);
  });

  it("別の利用者の属性は、invalid_token と区別できる失敗にする", () => {
    for (const attributes of [fullAttributes("a2"), emptyAttributes("a2")]) expect(key(inquire(some(attributes)))).toBe(rejected(tag("AccountMismatch")));
    expect(key(run("userInfo", some(accessTokenWith(everyScope)), 100, some(fullAttributes("a2"))))).toBe(invalidToken);
    expect(key(run("userInfo", none, 0, some(fullAttributes())))).toBe(invalidToken);
  });

  it("別の利用者の属性の失敗は、WWW-Authenticate を付けずに 500 にする", () => {
    const response = (error: Value) => key(run("userInfoErrorResponse", error));
    expect(response(tag("AccountMismatch"))).toBe(key({ kind: "record", fields: { status: 500, challenge: none, cacheControl: "no-store" } }));
    expect(response(tag("Rejected", tag("InvalidToken")))).toBe(
      key({ kind: "record", fields: { status: 401, challenge: some('Bearer realm="op", error="invalid_token"'), cacheControl: "no-store" } }),
    );
  });
});

describe("公開するクレーム", () => {
  const published = () => itemsOf(fieldOf(run("providerMetadata"), "claimsSupported")).map(String).toSorted();
  const idTokenNames = Object.values(idTokenClaimTable).map((c) => c.name);

  it("claims_supported は、UserInfo と ID Token で返すクレームと一致する", () => {
    const userInfo = namesOf(releasedTo(fullAttributes()));
    expect(published()).toEqual([...new Set(["sub", ...userInfo, ...idTokenNames])].toSorted());
    expect(published()).toEqual(["sub", ...Object.values(standard).flat(), "iss", "aud", "exp", "iat", "auth_time", "nonce", "acr"].toSorted());
  });

  it("認証の水準を設定していなければ、設定がある場合だけ返すクレームを公開しない", () => {
    const r = evaluateFn(withoutAuthenticationContext(sessionModule), referenceExterns, "providerMetadata", []);
    if (!r.ok) throw new Error(r.error.message);
    const configured = Object.values(idTokenClaimTable).filter((c) => c.presence === "configured").map((c) => String(c.name));
    expect(configured).toEqual(["acr"]);
    expect(itemsOf(fieldOf(r.value, "claimsSupported")).map(String).toSorted()).toEqual(published().filter((name) => !configured.includes(name)));
  });

  it("ID Token の項目と、公開する名前の一覧は、過不足なく対応し、省略できる項目だけを条件か設定によって返す", () => {
    const declared = sessionModule.types.find((t) => t.name === "IdTokenClaims");
    if (declared?.kind !== "record") throw new Error("IdTokenClaims がありません");
    const fields = declared.fields.map((f) => [f.name as string, f.ty.kind === "option"]);
    expect(Object.entries(idTokenClaimTable).map(([field, { presence }]) => [field, presence !== "always"])).toEqual(fields);
    expect(Object.entries(idTokenClaimTable).filter(([, { presence }]) => presence === "configured").map(([field]) => field)).toEqual(["acr"]);
  });
});
