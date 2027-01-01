import { ResponseProtection } from "../domain/response-protection.ts";

export const withSecurityHeaders = (response: Response, protection: ResponseProtection = ResponseProtection.baseline): Response => {
  const headers = new Headers(response.headers);
  for (const [name, value] of ResponseProtection.additionsTo(protection, response.headers)) headers.append(name, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
};
