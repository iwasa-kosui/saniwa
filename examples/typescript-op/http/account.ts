import { AccountId, successStatus } from "../../../generated/typescript/session.ts";
import type { BrowserId } from "../../../generated/typescript/session.ts";
import type { Rules } from "../config.ts";
import type { AccountOperations } from "../execution/account.ts";
import { sentFrom } from "../host/csrf.ts";
import type { Issuance } from "../host/random.ts";
import type { Views } from "../host/views.ts";
import { orElse } from "../option.ts";
import { readLoginCookie } from "./cookies.ts";
import type { Incoming } from "./incoming.ts";
import { noParameters, read } from "./parameters.ts";
import { htmlResponse } from "./responses.ts";
import { undecided } from "./undecided.ts";

type Dependencies = {
  readonly rules: Rules;
  readonly operations: AccountOperations;
  readonly views: Views;
  readonly issue: Issuance;
  readonly origin: string;
  readonly path: string;
};

const unfinished = "logout-unfinished";

export const createAccount = ({ rules, operations, views, issue, origin, path }: Dependencies) => {
  const browserOf = (headers: Headers): BrowserId => rules.browserIdOf(orElse(readLoginCookie(headers), issue.browserSecret));
  return {
    show: async ({ headers, query }: Incoming): Promise<Response> => {
      const accounts = operations.loggedIn(browserOf(headers));
      const target = read(query, unfinished, AccountId).value;
      return htmlResponse(successStatus, views.accounts(path, accounts, target.kind === "Some" && accounts.has(target.value)), []);
    },
    logout: async ({ headers, form }: Incoming): Promise<Response> => {
      if (!sentFrom(headers, origin)) return undecided.untrustedOrigin();
      const account = read(orElse(form, () => noParameters), "account", AccountId).value;
      if (account.kind === "None" || operations.logout(browserOf(headers), account.value) === "Applied") return undecided.seeOther(path);
      return undecided.seeOther(`${path}?${new URLSearchParams({ [unfinished]: account.value }).toString()}`);
    },
  };
};
