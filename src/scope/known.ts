import type { ScopeDef } from "../ir/ir.ts";
import type { Ident } from "../ir/name.ts";

export const knownViolatedIn = (scopes: readonly ScopeDef[]): ReadonlySet<Ident> =>
  new Set(scopes.flatMap((s) => (s.knownViolations ?? []).map((k) => k.invariant)));

export const isKnownViolated = (scopes: readonly ScopeDef[], invariant: string): boolean =>
  scopes.some((s) => (s.knownViolations ?? []).some((k) => k.invariant === invariant));
