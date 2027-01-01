import { defineDocument, listedUrls, namedAnchors, numberedAnchors } from "../../src/dsl/core.ts";

export const oidcCore = defineDocument({
  id: "oidc-core",
  title: "OpenID Connect Core 1.0",
  version: "errata set 2 (2023-12-15)",
  url: "https://openid.net/specs/openid-connect-core-1_0.html",
  sections: namedAnchors({
    "2": "IDToken",
    "3.1.2.1": "AuthRequest",
    "3.1.2.2": "AuthRequestValidation",
    "3.1.2.3": "Authenticates",
    "3.1.2.6": "AuthError",
    "3.1.3.1": "TokenRequest",
    "3.1.3.2": "TokenRequestValidation",
    "3.1.3.3": "TokenResponse",
    "5.3": "UserInfo",
    "5.3.2": "UserInfoResponse",
    "5.3.3": "UserInfoError",
    "5.4": "ScopeClaims",
    "6.1": "RequestObject",
    "6.2": "RequestUriParameter",
    "9": "ClientAuthentication",
    "15.1": "ServerMTI",
    "16.18": "TokenLifetime",
  }),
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
  sections: namedAnchors({
    "4": "name-prompt-parameter",
  }),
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
  sections: numberedAnchors,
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
  sections: numberedAnchors,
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
  sections: numberedAnchors,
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
  sections: numberedAnchors,
  keywordNotice: {
    section: "2",
    url: "https://www.rfc-editor.org/rfc/rfc8252.html#section-2",
    quote: "BCP 14 [RFC2119] [RFC8174] when, and only when, they appear in all capitals, as shown here.",
    quoteVerified: true,
  },
});

export const oidcDcr = defineDocument({
  id: "oidc-dcr",
  title: "OpenID Connect Dynamic Client Registration 1.0",
  version: "errata set 2 (2023-12-15)",
  url: "https://openid.net/specs/openid-connect-registration-1_0.html",
  sections: namedAnchors({
    "2": "ClientMetadata",
  }),
  keywordNotice: {
    section: "1.1",
    url: "https://openid.net/specs/openid-connect-registration-1_0.html#rnc",
    quote: "in this document are to be interpreted as described in RFC 2119",
    quoteVerified: true,
  },
});

export const rfc3986 = defineDocument({
  id: "rfc3986",
  title: "RFC 3986",
  version: "RFC 3986",
  url: "https://www.rfc-editor.org/rfc/rfc3986.html",
  sections: numberedAnchors,
  keywordNotice: {
    undeclared: {
      url: "https://www.rfc-editor.org/rfc/rfc3986.html",
      note: "全文を確認し、強さの語を RFC 2119 で解釈するという宣言は無い。小文字の must と should は、強さの語として扱わない",
    },
  },
});

export const rfc9110 = defineDocument({
  id: "rfc9110",
  title: "RFC 9110",
  version: "RFC 9110",
  url: "https://www.rfc-editor.org/rfc/rfc9110.html",
  sections: numberedAnchors,
  keywordNotice: {
    section: "2.2",
    url: "https://www.rfc-editor.org/rfc/rfc9110.html#section-2.2",
    quote: "when, and only when, they appear in all capitals, as shown here.",
    quoteVerified: true,
  },
});

export const oidcDiscovery = defineDocument({
  id: "oidc-discovery",
  title: "OpenID Connect Discovery 1.0",
  version: "errata set 2 (2023-12-15)",
  url: "https://openid.net/specs/openid-connect-discovery-1_0.html",
  sections: namedAnchors({
    "3": "ProviderMetadata",
    "4": "ProviderConfig",
    "4.2": "ProviderConfigurationResponse",
  }),
  keywordNotice: {
    section: "1.1",
    url: "https://openid.net/specs/openid-connect-discovery-1_0.html#rnc",
    quote: "document are to be interpreted as described in RFC 2119",
    quoteVerified: true,
  },
});

export const rfc9207 = defineDocument({
  id: "rfc9207",
  title: "RFC 9207",
  version: "RFC 9207",
  url: "https://www.rfc-editor.org/rfc/rfc9207.html",
  sections: numberedAnchors,
  keywordNotice: {
    section: "1.1",
    url: "https://www.rfc-editor.org/rfc/rfc9207.html#section-1.1",
    quote: "when, and only when, they appear in all capitals, as shown here.",
    quoteVerified: true,
  },
});

export const rfc8414 = defineDocument({
  id: "rfc8414",
  title: "RFC 8414",
  version: "RFC 8414",
  url: "https://www.rfc-editor.org/rfc/rfc8414.html",
  sections: numberedAnchors,
  keywordNotice: {
    section: "1.1",
    url: "https://www.rfc-editor.org/rfc/rfc8414.html#section-1.1",
    quote: "when, and only when, they appear in all capitals, as shown here.",
    quoteVerified: true,
  },
});

export const rfc6750 = defineDocument({
  id: "rfc6750",
  title: "RFC 6750",
  version: "RFC 6750",
  url: "https://www.rfc-editor.org/rfc/rfc6750.html",
  sections: numberedAnchors,
  keywordNotice: {
    section: "1.1",
    url: "https://www.rfc-editor.org/rfc/rfc6750.html#section-1.1",
    quote: "in this document are to be interpreted as described in",
    quoteVerified: true,
  },
});

export const rfc6265 = defineDocument({
  id: "rfc6265",
  title: "RFC 6265",
  version: "RFC 6265",
  url: "https://www.rfc-editor.org/rfc/rfc6265.html",
  sections: numberedAnchors,
  keywordNotice: {
    section: "2.1",
    url: "https://www.rfc-editor.org/rfc/rfc6265.html#section-2.1",
    quote: "in this document are to be interpreted as described in [RFC2119].",
    quoteVerified: true,
  },
});

export const owaspAsvs = defineDocument({
  id: "owasp-asvs",
  title: "OWASP Application Security Verification Standard",
  version: "5.0.0 (May 2025)",
  url: "https://github.com/OWASP/ASVS/tree/v5.0.0/5.0/en",
  sections: listedUrls({
    "7.2.4": "https://github.com/OWASP/ASVS/blob/v5.0.0/5.0/en/0x16-V7-Session-Management.md",
  }),
  keywordNotice: {
    undeclared: {
      url: "https://github.com/OWASP/ASVS/blob/v5.0.0/5.0/en/0x03-What-is-the-ASVS.md",
      note: "使い方を説明する章に、強さの語を RFC 2119 で解釈するという宣言は見当たらない。ほかの章は確認していない",
    },
  },
});

export const rfc7591 = defineDocument({
  id: "rfc7591",
  title: "RFC 7591",
  version: "RFC 7591",
  url: "https://www.rfc-editor.org/rfc/rfc7591.html",
  sections: numberedAnchors,
  keywordNotice: {
    section: "1.1",
    url: "https://www.rfc-editor.org/rfc/rfc7591.html#section-1.1",
    quote: "document are to be interpreted as described in [RFC2119].",
    quoteVerified: true,
  },
});

export const oauthCimd = defineDocument({
  id: "oauth-cimd",
  title: "OAuth Client ID Metadata Document",
  version: "draft-ietf-oauth-client-id-metadata-document-03 (2026-11-02)",
  url: "https://www.ietf.org/archive/id/draft-ietf-oauth-client-id-metadata-document-03.txt",
  sections: (_, section) =>
    numberedAnchors("https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03", section),
  keywordNotice: {
    section: "2",
    url: "https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-2",
    quote: "BCP 14 [RFC2119] [RFC8174] when, and only when, they appear in all capitals, as shown here.",
    quoteVerified: true,
  },
});

export const documents = [oidcCore, oidcPromptCreate, rfc6749, rfc6750, rfc7636, rfc9700, rfc8252, oidcDcr, rfc3986, rfc9110, oidcDiscovery, rfc9207, rfc8414, rfc6265, owaspAsvs, rfc7591, oauthCimd] as const;
