import { defineDocument } from "../../src/dsl/core.ts";

export const oidcCore = defineDocument({
  id: "oidc-core",
  title: "OpenID Connect Core 1.0",
  version: "errata set 2 (2023-12-15)",
  url: "https://openid.net/specs/openid-connect-core-1_0.html",
  keywordNotice: {
    section: "1.1",
    url: "https://openid.net/specs/openid-connect-core-1_0.html#rnc",
    quote: "in this document are to be interpreted as described in RFC 2119",
    quoteVerified: true,
  },
});

export const oidcPromptCreate = defineDocument({
  id: "oidc-prompt-create",
  title: "Initiating User Registration via OpenID Connect 1.0",
  version: "Final (2022-12-02)、版番号の記載なし",
  url: "https://openid.net/specs/openid-connect-prompt-create-1_0.html",
  keywordNotice: {
    section: "2",
    url: "https://openid.net/specs/openid-connect-prompt-create-1_0.html#name-requirements-notation-and-c",
    quote: "are to be interpreted as described in RFC 2119.",
    quoteVerified: true,
  },
});

export const rfc6749 = defineDocument({
  id: "rfc6749",
  title: "RFC 6749",
  version: "RFC 6749",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html",
  keywordNotice: {
    section: "1.9",
    url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-1.9",
    quote: "are to be interpreted as described in [RFC2119]",
    quoteVerified: true,
  },
});

export const rfc7636 = defineDocument({
  id: "rfc7636",
  title: "RFC 7636",
  version: "RFC 7636",
  url: "https://www.rfc-editor.org/rfc/rfc7636.html",
  keywordNotice: {
    section: "2",
    url: "https://www.rfc-editor.org/rfc/rfc7636.html#section-2",
    quote: "interpreted with their natural language meanings",
    quoteVerified: true,
  },
});

export const rfc9700 = defineDocument({
  id: "rfc9700",
  title: "RFC 9700",
  version: "RFC 9700",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html",
  keywordNotice: {
    section: "1.2",
    url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-1.2",
    quote: "when, and only when, they appear in all capitals, as shown here.",
    quoteVerified: true,
  },
});

export const documents = [oidcCore, oidcPromptCreate, rfc6749, rfc7636, rfc9700] as const;
