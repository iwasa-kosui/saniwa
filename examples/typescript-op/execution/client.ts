import { err, none, ok, some } from "../../../generated/typescript/runtime.ts";
import type { Option, Result } from "../../../generated/typescript/runtime.ts";
import { ExchangeActionInput } from "../../../generated/typescript/session.ts";
import type {
  BearerErrorResponse, BearerParams, ExchangeError, IdTokenClaims, TokenErrorResponse, TokenParams, TokenResponse, UserInfo,
} from "../../../generated/typescript/session.ts";
import type { Rules } from "../config.ts";
import { AccountDirectory } from "../host/accounts.ts";
import type { Account } from "../host/accounts.ts";
import type { Issuance } from "../host/random.ts";
import { lookup } from "../option.ts";
import type { Store } from "../store/memory.ts";
import { ProviderState } from "./state.ts";

export type Exchanged = { readonly response: TokenResponse; readonly idToken: IdTokenClaims };
export type Inquired = { readonly userInfo: UserInfo; readonly account: Account };

export const createClientOperations = (rules: Rules, store: Store<ProviderState>, issue: Issuance) => {
  const rejected = (failure: Option<ExchangeError>) => err<Exchanged, TokenErrorResponse>(rules.tokenErrorResponse(rules.tokenErrorOf(failure)));

  return {
    exchange: (params: TokenParams): Result<Exchanged, TokenErrorResponse> => {
      const checked = rules.checkTokenRequest(params);
      if (checked.kind === "Err") return err(rules.tokenErrorResponse(checked.value));
      const { code, input } = checked.value;
      const accessToken = issue.accessToken();
      return store.transact((state) => {
        const outcome = rules.exchangeAction(state.session, ExchangeActionInput.of({
          codeId: code,
          client: input.client,
          credentials: input.credentials,
          uri: input.redirectUri,
          verifier: input.verifier,
          accessToken,
        }));
        switch (outcome.kind) {
          case "Applied": {
            const token = outcome.value.tokens.get(rules.tokenIdOf(accessToken));
            const response = rules.tokenResponse(accessToken, token, outcome.value.clock);
            return { state: ProviderState.advance(state, outcome.value), value: ok({ response, idToken: token.idToken }) };
          }
          case "AppliedWithError":
            return { state: ProviderState.advance(state, outcome.value.state), value: rejected(some(outcome.value.error)) };
          case "Refused":
            return { state, value: rejected(some(outcome.value)) };
          case "NotApplicable":
            return { state, value: rejected(none()) };
        }
      });
    },
    inquire: (params: BearerParams): Result<Inquired, BearerErrorResponse> => {
      const checked = rules.checkBearerRequest(params);
      if (checked.kind === "Err") return err(rules.bearerErrorResponse(checked.value));
      return store.read(({ session, directory }) => {
        const found = rules.userInfo(lookup(session.tokens, checked.value), session.clock);
        return found.kind === "Ok"
          ? ok({ userInfo: found.value, account: AccountDirectory.get(directory, found.value.subject) })
          : err(rules.bearerErrorResponse(found.value));
      });
    },
  };
};

export type ClientOperations = ReturnType<typeof createClientOperations>;
