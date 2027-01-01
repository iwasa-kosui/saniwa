import { none, some, stringType, ValueSet } from "../../generated/typescript/runtime.ts";
import type { Brand, Option } from "../../generated/typescript/runtime.ts";
import { ApplicationType } from "../../generated/typescript/session.ts";
import type { ClientRegistration, RedirectUri } from "../../generated/typescript/session.ts";
import type { Rules } from "./config.ts";

export type BrowserOrigin = Brand<string, "BrowserOrigin">;
export const BrowserOrigin = stringType<BrowserOrigin>("BrowserOrigin", { charset: "ascii", minLength: 1 });

const httpsOriginsOf = (uri: RedirectUri): readonly BrowserOrigin[] => {
  if (!URL.canParse(uri)) return [];
  const { protocol, origin } = new URL(uri);
  return protocol === "https:" ? [BrowserOrigin.from(origin)] : [];
};

const browserOrigins: unique symbol = Symbol("BrowserOrigins");
export type BrowserOrigins = { readonly [browserOrigins]: true; readonly origins: ValueSet<BrowserOrigin> };
export const BrowserOrigins = {
  of: (registrations: readonly ClientRegistration[], applicationTypeOf: Rules["effectiveApplicationType"]): BrowserOrigins => ({
    [browserOrigins]: true,
    origins: ValueSet.from(
      registrations
        .filter(({ applicationType, authentication }) => authentication.kind === "NoAuthentication" && applicationTypeOf(applicationType) === ApplicationType.Web)
        .flatMap(({ redirectUris }) => [...redirectUris].flatMap(httpsOriginsOf)),
    ),
  }),
  match: (current: BrowserOrigins, presented: unknown): Option<BrowserOrigin> => {
    const found = [...current.origins].find((origin) => origin === presented);
    return found === undefined ? none() : some(found);
  },
};
