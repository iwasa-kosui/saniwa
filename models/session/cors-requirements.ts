import { defineRequirement } from "../../src/dsl/core.ts";
import { oidcDiscovery, rfc10017, rfc9700 } from "./documents.ts";

export const rfc9700CorsClientEndpoints = defineRequirement({
  id: "rfc9700/cors/client-accessed-endpoints",
  title: "クライアントが直接呼ぶエンドポイントで CORS に対応してよい",
  source: rfc9700.section("2.6"),
  statement: {
    level: "MAY",
    quote: "endpoints directly accessed by such clients including the Token Endpoint, Authorization Server Metadata Endpoint, jwks_uri Endpoint, and Dynamic Client Registration Endpoint MAY support the use of Cross-Origin Resource Sharing (CORS)",
    verified: true,
  },
  applicability: { subject: "OP", condition: "トークン、メタデータ、jwks_uri、Dynamic Client Registration のエンドポイント" },
});

export const rfc9700CorsAuthorization = defineRequirement({
  id: "rfc9700/cors/authorization-endpoint",
  title: "認可エンドポイントで CORS に対応しない",
  source: rfc9700.section("2.6"),
  statement: {
    level: "MUST NOT",
    quote: "CORS MUST NOT be supported at the authorization endpoint, as the client does not access this endpoint directly",
    verified: true,
  },
  applicability: { subject: "OP", condition: "認可エンドポイント" },
});

export const rfc10017CorsHeaders = defineRequirement({
  id: "rfc10017/cors/necessary-headers",
  title: "ブラウザのアプリケーションに必要な CORS のヘッダーを返す",
  source: rfc10017.section("6.3.3.4"),
  statement: {
    level: "MUST",
    quote: "The authorization server and the resource server MUST send necessary CORS headers (defined in [Fetch]) to enable the application to make the necessary cross-origin requests.",
    verified: true,
  },
  applicability: { subject: "OP", condition: "ブラウザのアプリケーションが認可サーバーかリソースサーバーを別のオリジンから呼ぶとき" },
});

export const discoveryCorsClientEndpoints = defineRequirement({
  id: "oidc-discovery/cors/client-accessed-endpoints",
  title: "クライアントが直接呼ぶエンドポイントで CORS に対応する",
  source: oidcDiscovery.section("3"),
  statement: {
    level: "SHOULD",
    quote: "The Token Endpoint, UserInfo Endpoint, jwks_uri endpoint, Dynamic Client Registration Endpoint, and any other endpoints directly accessed by Clients SHOULD support the use of Cross-Origin Resource Sharing (CORS)",
    verified: true,
  },
  applicability: { subject: "OP", condition: "トークン、UserInfo、jwks_uri、Dynamic Client Registration などのエンドポイント" },
});

export const discoveryCorsAuthorization = defineRequirement({
  id: "oidc-discovery/cors/authorization-endpoint",
  title: "認可エンドポイントで CORS を使わない",
  source: oidcDiscovery.section("3"),
  statement: {
    level: "NOT RECOMMENDED",
    quote: "The use of CORS at the Authorization Endpoint is NOT RECOMMENDED as it is redirected to by the client and not directly accessed.",
    verified: true,
  },
  applicability: { subject: "OP", condition: "認可エンドポイント" },
});

export const discoveryCorsConfiguration = defineRequirement({
  id: "oidc-discovery/cors/openid-configuration",
  title: "openid-configuration のエンドポイントで CORS に対応する",
  source: oidcDiscovery.section("4"),
  statement: {
    level: "SHOULD",
    quote: "The openid-configuration endpoint SHOULD support the use of Cross-Origin Resource Sharing (CORS)",
    verified: true,
  },
  applicability: { subject: "OP", condition: "openid-configuration のエンドポイント" },
});

export const corsRequirements = [
  rfc9700CorsClientEndpoints,
  rfc9700CorsAuthorization,
  rfc10017CorsHeaders,
  discoveryCorsClientEndpoints,
  discoveryCorsAuthorization,
  discoveryCorsConfiguration,
] as const;
