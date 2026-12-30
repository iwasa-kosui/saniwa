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

export const rfc8252 = defineDocument({
  id: "rfc8252",
  title: "RFC 8252",
  version: "RFC 8252",
  url: "https://www.rfc-editor.org/rfc/rfc8252.html",
  keywordNotice: {
    section: "未確認",
    url: "https://www.rfc-editor.org/rfc/rfc8252.html",
    quote: "強さの語の解釈の宣言は、取得したデータに無い。未確認",
    quoteVerified: false,
  },
});

export const oidcDcr = defineDocument({
  id: "oidc-dcr",
  title: "OpenID Connect Dynamic Client Registration 1.0",
  version: "errata set 2 (2023-12-15)",
  url: "https://openid.net/specs/openid-connect-registration-1_0.html",
  keywordNotice: {
    section: "未確認",
    url: "https://openid.net/specs/openid-connect-registration-1_0.html",
    quote: "強さの語の解釈の宣言は、取得したデータに無い。未確認",
    quoteVerified: false,
  },
});

export const documents = [oidcCore, oidcPromptCreate, rfc6749, rfc7636, rfc9700, rfc8252, oidcDcr] as const;
