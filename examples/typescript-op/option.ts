import { none, some } from "../../generated/typescript/runtime.ts";
import type { Option, Result, ValueMap } from "../../generated/typescript/runtime.ts";

export const optionOf = <T, E>(result: Result<T, E>): Option<T> => (result.kind === "Ok" ? some(result.value) : none());

export const lookup = <K, V>(map: ValueMap<K, V>, key: K): Option<V> => (map.has(key) ? some(map.get(key)) : none());

export const mapOption = <T, U>(option: Option<T>, f: (value: T) => U): Option<U> => (option.kind === "Some" ? some(f(option.value)) : none());

export const orElse = <T>(option: Option<T>, fallback: () => T): T => (option.kind === "Some" ? option.value : fallback());
