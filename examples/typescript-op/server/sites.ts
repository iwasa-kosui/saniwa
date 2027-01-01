import { err, int, ok } from "../../../generated/typescript/runtime.ts";
import type { Result } from "../../../generated/typescript/runtime.ts";
import type { Repeat } from "../host/timer.ts";
import { listen } from "./listen.ts";
import type { ListenFailure, Site } from "./listen.ts";

const sweepInterval = int(10);

export type SitesDependencies = {
  readonly sites: readonly Site[];
  readonly sweep: () => void;
  readonly repeat: Repeat;
  readonly reportError: (error: unknown) => void;
};

export const openSites = async ({ sites, sweep, repeat, reportError }: SitesDependencies): Promise<Result<{ readonly close: () => Promise<void> }, readonly ListenFailure[]>> => {
  const attempts = await Promise.all(sites.map(listen));
  const close = async (): Promise<void> => {
    await Promise.all(attempts.map((attempt) => (attempt.kind === "Ok" ? attempt.value.close() : undefined)));
  };
  const failures = attempts.flatMap((attempt) => (attempt.kind === "Err" ? [attempt.value] : []));
  if (failures.length > 0) {
    await close();
    return err(failures);
  }
  const guardedSweep = (): void => {
    try {
      sweep();
    } catch (error) {
      reportError(error);
    }
  };
  const stopSweeping = repeat(guardedSweep, sweepInterval);
  return ok({
    close: () => {
      stopSweeping();
      return close();
    },
  });
};
