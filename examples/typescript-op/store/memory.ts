export type Step<S, T> = { readonly state: S; readonly value: T };

export type Store<S> = {
  readonly read: <T>(query: (state: S) => T) => T;
  readonly transact: <T>(run: (state: S) => Step<S, T>) => T;
};

export type OpenStore = <S>(initial: S, refresh: (state: S) => S) => Store<S>;

export const createMemoryStore = <S>(initial: S, refresh: (state: S) => S): Store<S> => {
  let current = initial;
  return {
    read: (query) => query(refresh(current)),
    transact: (run) => {
      const { state, value } = run(refresh(current));
      current = state;
      return value;
    },
  };
};
