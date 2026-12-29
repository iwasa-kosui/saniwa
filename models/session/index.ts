import { defineModule } from "../../src/dsl/core.ts";
import { fnAbstractions, typeAbstractions } from "./abstractions.ts";
import { decisions } from "./decisions.ts";
import { documents } from "./documents.ts";
import { invariants, reaches } from "./invariants.ts";
import { requirements } from "./requirements.ts";
import {
  codeLifetime,
  externs,
  initialPending,
  registeredRedirects,
  ruleFns,
} from "./rules.ts";
import { notAppliedRequirements } from "./notapplied.ts";
import { scopes } from "./scopes.ts";
import { allTypes } from "./types.ts";
import { unaddressedRequirements } from "./unaddressed.ts";
import { actions, consts as universeConsts, initialization, stateVars } from "./world.ts";

export const sessionModule = defineModule({
  name: "session",
  documents,
  requirements,
  decisions,
  unaddressed: unaddressedRequirements,
  notApplied: notAppliedRequirements,
  types: allTypes,
  externs,
  consts: [codeLifetime, registeredRedirects, initialPending, ...universeConsts],
  fns: ruleFns,
  vars: stateVars,
  init: initialization,
  actions,
  invariants,
  reaches,
  typeAbstractions,
  fnAbstractions,
  scopes,
});

export const reachDepths: Readonly<Record<string, number>> = {
  reachNone: 1,
  reachNoPrompt: 1,
  reachNoRedirect: 1,
  reachExchange: 2,
};
