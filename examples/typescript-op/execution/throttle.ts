import { err, ok } from "../../../generated/typescript/runtime.ts";
import type { Int, Result } from "../../../generated/typescript/runtime.ts";
import { LoginThrottle } from "../domain/login-throttle.ts";
import type { LoginReservation, ThrottlePolicy, ThrottleRefusal } from "../domain/login-throttle.ts";
import type { RequestSource } from "../domain/request-source.ts";
import type { Username } from "../host/accounts.ts";
import type { Store } from "../store/memory.ts";

export const createThrottleOperations = (policy: ThrottlePolicy, store: Store<LoginThrottle>, now: () => Int) => ({
  reserveLogin: (username: Username, source: RequestSource): Result<LoginReservation, ThrottleRefusal> =>
    store.transact((state) => {
      const attempted = LoginThrottle.reserveLogin(state, policy, username, source, now());
      return attempted.kind === "Ok"
        ? { state: attempted.value.throttle, value: ok(attempted.value.reservation) }
        : { state: attempted.value.throttle, value: err(attempted.value.refusal) };
    }),
  reserveRegistration: (source: RequestSource): Result<void, ThrottleRefusal> =>
    store.transact((state) => {
      const reserved = LoginThrottle.reserveRegistration(state, policy, source, now());
      return reserved.kind === "Ok"
        ? { state: reserved.value, value: ok(undefined) }
        : { state: reserved.value.throttle, value: err(reserved.value.refusal) };
    }),
  fail: (reservation: LoginReservation): void =>
    store.transact((state) => ({ state: LoginThrottle.fail(state, policy, reservation, now()), value: undefined })),
  succeed: (reservation: LoginReservation): void =>
    store.transact((state) => ({ state: LoginThrottle.succeed(state, policy, reservation, now()), value: undefined })),
});

export type ThrottleOperations = ReturnType<typeof createThrottleOperations>;
