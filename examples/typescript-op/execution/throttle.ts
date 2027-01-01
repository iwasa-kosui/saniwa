import { err, ok } from "../../../generated/typescript/runtime.ts";
import type { Int, Result } from "../../../generated/typescript/runtime.ts";
import { AuthorizationReservation, LoginReservation, LoginThrottle, ThrottleKey } from "../domain/login-throttle.ts";
import type { AttemptId, AttemptRefused, ThrottleEntries, ThrottlePolicy, ThrottleRefusal } from "../domain/login-throttle.ts";
import type { RequestSource } from "../domain/request-source.ts";
import type { Username } from "../host/accounts.ts";
import type { ThrottleStore } from "../store/throttle.ts";

export const createThrottleOperations = (policy: ThrottlePolicy, store: ThrottleStore, now: () => Int, issueId: () => AttemptId) => {
  const attempted = <T>(
    keys: readonly ThrottleKey[], decide: (entries: ThrottleEntries) => Result<ThrottleEntries, AttemptRefused>, admitted: T,
  ): Result<T, ThrottleRefusal> =>
    store.transact(keys, (entries) => {
      const decided = decide(entries);
      return decided.kind === "Ok"
        ? { state: decided.value, value: ok(admitted) }
        : { state: decided.value.entries, value: err(decided.value.refusal) };
    });

  return {
    reserveLogin: (username: Username, source: RequestSource): Result<LoginReservation, ThrottleRefusal> => {
      const reservation = LoginReservation.of(issueId(), username, source);
      return attempted(
        LoginReservation.keys(reservation), (entries) => LoginThrottle.reserveLogin(entries, policy, reservation.id, now()), reservation,
      );
    },
    reserveRegistration: (source: RequestSource): Result<void, ThrottleRefusal> =>
      attempted([ThrottleKey.registration(source)], (entries) => LoginThrottle.reserveRegistration(entries, policy, issueId(), now()), undefined),
    reserveAuthorization: (source: RequestSource): Result<AuthorizationReservation, ThrottleRefusal> => {
      const reservation = AuthorizationReservation.of(issueId(), source);
      return attempted(
        [reservation.source], (entries) => LoginThrottle.reserveAuthorization(entries, policy, reservation.id, now()), reservation,
      );
    },
    withdrawAuthorization: ({ id, source }: AuthorizationReservation): void =>
      store.transact([source], (entries) => ({ state: LoginThrottle.withdrawAuthorization(entries, policy, id, now()), value: undefined })),
    fail: (reservation: LoginReservation): void =>
      store.transact(LoginReservation.keys(reservation), (entries) => ({
        state: LoginThrottle.fail(entries, policy, reservation.id, now()), value: undefined,
      })),
    succeed: (reservation: LoginReservation): void =>
      store.transact(LoginReservation.keys(reservation), (entries) => ({
        state: LoginThrottle.succeed(entries, policy, reservation.id, now()), value: undefined,
      })),
  };
};

export type ThrottleOperations = ReturnType<typeof createThrottleOperations>;
