import { int, none, some } from "../../../generated/typescript/runtime.ts";
import type { Int, Option, Result } from "../../../generated/typescript/runtime.ts";

export type RequestParameters = ReadonlyMap<string, readonly string[]>;

export type Reading<T> = { readonly value: T; readonly malformed: boolean };

export type TextParser<T> = { readonly parse: (input: unknown) => Result<T, unknown> };

export const parametersOf = (given: URLSearchParams): RequestParameters => {
  const found = new Map<string, string[]>();
  for (const [name, value] of given) {
    if (value === "") continue;
    const values = found.get(name);
    if (values === undefined) found.set(name, [value]);
    else values.push(value);
  }
  return found;
};

export const sizeOf = (given: URLSearchParams): Int =>
  int([...given].reduce((total, [name, value]) => total + Buffer.byteLength(name, "utf8") + Buffer.byteLength(value, "utf8"), 0));

export const noParameters: RequestParameters = new Map();

export const hasRepeated = (parameters: RequestParameters): boolean => [...parameters.values()].some((values) => values.length > 1);

export const read = <T>(parameters: RequestParameters, name: string, parser: TextParser<T>): Reading<Option<T>> => {
  const [first, ...others] = parameters.get(name) ?? [];
  if (first === undefined) return { value: none(), malformed: false };
  if (others.length > 0) return { value: none(), malformed: true };
  const parsed = parser.parse(first);
  return parsed.kind === "Ok" ? { value: some(parsed.value), malformed: false } : { value: none(), malformed: true };
};

export const readOr = <T>(parameters: RequestParameters, name: string, parser: TextParser<T>, absent: T): Reading<T> => {
  const { value, malformed } = read(parameters, name, parser);
  return { value: value.kind === "Some" ? value.value : absent, malformed };
};
