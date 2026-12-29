export type Ok<T> = { readonly ok: true; readonly value: T };
export type Err<E> = { readonly ok: false; readonly error: E };
export type Result<T, E> = Ok<T> | Err<E>;

export const Result = {
  ok: <T>(value: T): Ok<T> => ({ ok: true, value }),
  err: <E>(error: E): Err<E> => ({ ok: false, error }),
  map: <T, U, E>(result: Result<T, E>, f: (value: T) => U): Result<U, E> =>
    result.ok ? Result.ok(f(result.value)) : result,
  andThen: <T, U, E>(result: Result<T, E>, f: (value: T) => Result<U, E>): Result<U, E> =>
    result.ok ? f(result.value) : result,
  collect: <T, E>(results: readonly Result<T, E>[]): Result<readonly T[], E> => {
    const values: T[] = [];
    for (const r of results) {
      if (!r.ok) return r;
      values.push(r.value);
    }
    return Result.ok(values);
  },
} as const;
