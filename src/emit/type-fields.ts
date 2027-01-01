import type { TypeDecl } from "../ir/ir.ts";

export type FieldUse = "used" | { readonly unused: string };

type Uses<F extends PropertyKey> = [F] extends [never] ? Readonly<Record<string, never>> : { readonly [P in F]: FieldUse };

export type TypeFieldUses<D extends { readonly kind: string } = TypeDecl> = {
  readonly [K in D["kind"]]: Uses<Exclude<keyof Extract<D, { readonly kind: K }>, "kind" | "name">>;
};

export const constrained = { constraint: "used" } as const;
export const checkerOnly = { unused: "失敗の理由の型かどうかは、検査器が規則を確認するときにだけ使う" } as const;
export const singleUnit = { unused: "単位は seconds だけなので、分岐しない" } as const;
