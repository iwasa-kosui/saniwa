import { describe, expect, it } from "vitest";
import { typeFields as blood } from "../src/emit/blood/emit.ts";
import { typeFields as go } from "../src/emit/go/emit.ts";
import { typeFields as java } from "../src/emit/java/emit.ts";
import { typeFields as quint } from "../src/emit/quint/emit.ts";
import { typeFields as rust } from "../src/emit/rust/emit.ts";
import type { TypeFieldUses } from "../src/emit/type-fields.ts";
import { typeFields as typescript } from "../src/emit/typescript/emit.ts";
import type { TypeDecl } from "../src/ir/ir.ts";

type Extended<K extends TypeDecl["kind"]> = TypeDecl extends infer D
  ? D extends { readonly kind: K }
    ? D & { readonly addedOption?: true }
    : D
  : never;

describe("生成器の型の項目の表", () => {
  it("型に項目を加えると、どの生成器の表も型検査で拒否する", () => {
    const wrong = () => [
      // @ts-expect-error
      quint satisfies TypeFieldUses<Extended<"string">>,
      // @ts-expect-error
      typescript satisfies TypeFieldUses<Extended<"string">>,
      // @ts-expect-error
      go satisfies TypeFieldUses<Extended<"string">>,
      // @ts-expect-error
      java satisfies TypeFieldUses<Extended<"string">>,
      // @ts-expect-error
      rust satisfies TypeFieldUses<Extended<"string">>,
      // @ts-expect-error
      blood satisfies TypeFieldUses<Extended<"string">>,
    ];
    expect(typeof wrong).toBe("function");
  });

  it("項目の無い種類に項目を加えても、表を型検査で拒否する", () => {
    // @ts-expect-error
    const wrong = () => typescript satisfies TypeFieldUses<Extended<"id">>;
    expect(typeof wrong).toBe("function");
  });

  it("型に無い項目と、理由の無い「使わない」を型検査で拒否する", () => {
    const wrong = () => [
      // @ts-expect-error
      { ...typescript, id: { addedOption: "used" } } satisfies TypeFieldUses,
      { ...typescript, bytes: {
        ...typescript.bytes,
        // @ts-expect-error
        addedOption: "used",
      } } satisfies TypeFieldUses,
      { ...typescript, record: {
        // @ts-expect-error
        fields: {},
      } } satisfies TypeFieldUses,
    ];
    expect(typeof wrong).toBe("function");
  });
});
