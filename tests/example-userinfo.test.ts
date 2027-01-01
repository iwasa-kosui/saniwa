import { describe, expect, it } from "vitest";
import { demoAttributes } from "../examples/typescript-op/demo.ts";
import type { AccountAttributes } from "../examples/typescript-op/host/accounts.ts";
import { createUserInfo } from "../examples/typescript-op/http/userinfo.ts";
import { err, int, none, some } from "../generated/typescript/runtime.ts";
import * as session from "../generated/typescript/session.ts";
import { standardExterns } from "../generated/typescript/standard.ts";
import {
  authorizeWithLogin, codeOf, createAuthorization, createBrowser, createProvider, exchange, issuer, jsonOf, textIn, userInfo, verifiedClaims,
  loopback,
} from "./support/example-op.ts";

const everyScope = "openid profile email address phone";

const inquire = async (attributes: AccountAttributes) => {
  const provider = createProvider(["alice"], session.PkceRequirement.AllClients, undefined, undefined, attributes);
  const authorization = createAuthorization("public", { scope: everyScope });
  const code = codeOf(await authorizeWithLogin(createBrowser(provider), authorization, "alice"));
  const tokens = await jsonOf(await exchange(provider, { client_id: "public", code, code_verifier: authorization.verifier }));
  const response = await userInfo(provider, textIn(tokens, "access_token"));
  const idToken = await verifiedClaims(provider, textIn(tokens, "id_token"));
  const metadata = await jsonOf(await provider.handler(new Request(`${issuer}/.well-known/openid-configuration`)));
  expect(provider.errors).toEqual([]);
  return { info: Object.fromEntries(await jsonOf(response)), idToken, published: metadata.get("claims_supported") };
};

describe("参考実装の UserInfo", () => {
  it("すべての scope と属性があれば、JSON の型と値をそのまま返し、返すクレームは Discovery の claims_supported と一致する", async () => {
    const { info, idToken, published } = await inquire(demoAttributes);
    expect(info).toEqual({
      sub: idToken.get("sub"),
      name: "Demo User",
      given_name: "Demo",
      family_name: "User",
      middle_name: "Sample",
      nickname: "demo-nickname",
      preferred_username: "demo",
      profile: "https://profile.example.com/demo",
      picture: "https://images.example.com/demo.png",
      website: "https://www.example.com/demo",
      gender: "unspecified",
      birthdate: "2000-01-01",
      zoneinfo: "Etc/UTC",
      locale: "en-US",
      updated_at: 1_700_000_000,
      email: "demo@example.com",
      email_verified: true,
      phone_number: "+12025550101",
      phone_number_verified: false,
      address: {
        formatted: "1 Example Street, Example City, Example Region 00000, Example Country",
        street_address: "1 Example Street",
        locality: "Example City",
        region: "Example Region",
        postal_code: "00000",
        country: "Example Country",
      },
    });
    expect(Array.isArray(published) ? published.toSorted() : published).toEqual([...new Set([...Object.keys(info), ...idToken.keys()])].toSorted());
  });

  it("値の無いクレームは、項目ごと省く", async () => {
    const { info } = await inquire({
      ...demoAttributes,
      name: none(),
      updatedAt: none(),
      email: none(),
      address: some(session.PostalAddress.of({
        formatted: none(), streetAddress: none(), locality: some(session.AddressText.from("Example City")), region: none(), postalCode: none(), country: none(),
      })),
    });
    for (const name of ["name", "updated_at", "email", "email_verified"]) expect(info, name).not.toHaveProperty(name);
    expect(info["address"]).toEqual({ locality: "Example City" });
  });

  it("住所のメンバーがすべて無ければ、address を返さない", async () => {
    const { info } = await inquire({
      ...demoAttributes,
      address: some(session.PostalAddress.of({ formatted: none(), streetAddress: none(), locality: none(), region: none(), postalCode: none(), country: none() })),
    });
    expect(info).not.toHaveProperty("address");
  });

  it("別の利用者の属性の失敗は、WWW-Authenticate を付けずに 500 で返す", async () => {
    const rules = session.create(standardExterns, session.modelConfig);
    const handle = createUserInfo({
      exchange: () => {
        throw new Error("使いません");
      },
      inquire: () => err(rules.userInfoErrorResponse(session.UserInfoError.AccountMismatch)),
    });
    const response = await handle({ headers: new Headers(), query: new Map(), form: none(), encodedForm: "", source: loopback, querySize: int(0), formSize: int(0) });
    expect([response.status, response.headers.get("www-authenticate"), response.headers.get("cache-control")]).toEqual([500, null, "no-store"]);
    expect(await response.text()).toBe("");
  });
});
