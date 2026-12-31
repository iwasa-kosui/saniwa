export type AuthorizationHeader =
  | { readonly kind: "Absent" }
  | { readonly kind: "Repeated" }
  | { readonly kind: "Presented"; readonly scheme: string; readonly credentials: string };

const authParameter = /^\s*[!#$%&'*+\-.^_`|~0-9A-Za-z]+\s*=/u;

export const readAuthorizationHeader = (headers: Headers): AuthorizationHeader => {
  const value = headers.get("authorization");
  if (value === null) return { kind: "Absent" };
  if (value.split(",").slice(1).some((part) => !authParameter.test(part))) return { kind: "Repeated" };
  const [scheme = "", ...rest] = value.trim().split(" ");
  return { kind: "Presented", scheme: scheme.toLowerCase(), credentials: rest.join(" ").trim() };
};
