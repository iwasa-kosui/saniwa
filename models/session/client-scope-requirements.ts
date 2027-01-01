import { defineRequirement } from "../../src/dsl/core.ts";
import { rfc6749 } from "./documents.ts";

export const rfcScopeMayIgnore = defineRequirement({
  id: "rfc6749/scope/may-ignore",
  title: "認可サーバーの方針に基づいて、要求された scope の一部か全部を無視してよい",
  document: rfc6749,
  section: "3.3",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-3.3",
  keyword: "MAY",
  quote: "The authorization server MAY fully or partially ignore the scope requested by the client, based on the authorization server policy or the resource owner's instructions.",
  quoteVerified: true,
  subject: "OP",
  condition: "クライアントが scope を要求するとき",
});

export const rfcScopeByClient = defineRequirement({
  id: "rfc6749/scope/client-identity",
  title: "要求された scope の扱いを決めるときに、クライアントの身元を考慮する",
  document: rfc6749,
  section: "10.3",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-10.3",
  keyword: "SHOULD",
  quote: "The authorization server SHOULD take the client identity into account when choosing how to honor the requested scope and MAY issue an access token with less rights than requested.",
  quoteVerified: true,
  subject: "OP",
  condition: "アクセストークンを発行するとき",
});

export const clientScopeRequirements = [rfcScopeMayIgnore, rfcScopeByClient] as const;
