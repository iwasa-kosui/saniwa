import { none, some } from "../../../generated/typescript/runtime.ts";
import type { Option } from "../../../generated/typescript/runtime.ts";
import { AccountId } from "../../../generated/typescript/session.ts";
import type { BrowserSecret, RequestId } from "../../../generated/typescript/session.ts";
import type { Rules } from "../config.ts";
import type { BrowserOperations, Operated } from "../execution/browser.ts";
import type { BrowserAction } from "../execution/state.ts";
import { Password, Username } from "../host/accounts.ts";
import type { PasswordHash } from "../host/accounts.ts";
import { sentFrom } from "../host/csrf.ts";
import type { Issuance } from "../host/random.ts";
import { notices } from "../host/views.ts";
import type { Notice } from "../host/views.ts";
import { mapOption, orElse } from "../option.ts";
import { hasRequestCookie, loginCookie, readLoginCookie, readRequestCookie, removedRequestCookie } from "./cookies.ts";
import type { Incoming } from "./incoming.ts";
import type { Pages } from "./pages.ts";
import { noParameters, read } from "./parameters.ts";
import type { RequestParameters } from "./parameters.ts";
import { undecided } from "./undecided.ts";

type Dependencies = {
  readonly rules: Rules;
  readonly operations: BrowserOperations;
  readonly pages: Pages;
  readonly issue: Issuance;
  readonly origin: string;
  readonly authenticate: (username: Username, password: Password) => Promise<Option<AccountId>>;
  readonly hashPassword: (password: Password) => Promise<PasswordHash>;
};

type Answer = Operated & { readonly notice: Option<Notice> };
type Operation = (action: BrowserAction, form: RequestParameters) => Promise<Answer>;

export const createInteraction = ({ rules, operations, pages, issue, origin, authenticate, hashPassword }: Dependencies) => {
  const answered = (operated: Operated): Answer => ({ ...operated, notice: none() });
  const unchanged = (action: BrowserAction, notice: Notice): Answer => ({ ...operations.current(action), notice: some(notice) });

  const whenAvailable = async (action: BrowserAction, run: () => Promise<Answer>): Promise<Answer> => {
    const found = operations.current(action);
    return found.page.kind === "ShowError" ? answered(found) : run();
  };

  const credentialsOf = (form: RequestParameters) => ({
    username: read(form, "username", Username).value,
    password: read(form, "password", Password).value,
  });

  const byName: ReadonlyMap<string, Operation> = new Map<string, Operation>([
    ["login", (action, form) => whenAvailable(action, async () => {
      const { username, password } = credentialsOf(form);
      const account = username.kind === "Some" && password.kind === "Some" ? await authenticate(username.value, password.value) : none<AccountId>();
      return account.kind === "Some" ? answered(operations.login(action, account.value)) : unchanged(action, notices.authenticationFailed);
    })],
    ["register", (action, form) => whenAvailable(action, async () => {
      const { username, password } = credentialsOf(form);
      if (username.kind === "None" || password.kind === "None") return unchanged(action, notices.unusableCredentials);
      return answered(operations.register(action, username.value, await hashPassword(password.value)));
    })],
    ["select-account", async (action, form) => {
      const account = read(form, "account", AccountId).value;
      return account.kind === "Some" ? answered(operations.selectAccount(action, account.value)) : unchanged(action, notices.accountNotSelected);
    }],
    ["consent", async (action, form) => {
      const account = read(form, "account", AccountId).value;
      return account.kind === "Some" ? answered(operations.consent(action, account.value)) : unchanged(action, notices.consentUnreadable);
    }],
    ["complete", async (action, form) => {
      const { value: displayed, malformed } = read(form, "account", AccountId);
      return answered(malformed ? operations.current(action) : operations.complete(action, displayed));
    }],
    ["cancel", async (action) => answered(operations.cancel(action))],
  ]);

  const cookiesOf = (headers: Headers, rid: RequestId, { page, loginCookie: renewed }: Answer): readonly string[] => [
    ...orElse(mapOption(renewed, (secret: BrowserSecret) => [loginCookie(secret)]), () => []),
    ...((page.kind === "Redirect" || page.kind === "ShowError") && hasRequestCookie(headers, rid) ? [removedRequestCookie(rid)] : []),
  ];

  return (rid: RequestId, name: string): ((incoming: Incoming) => Promise<Response>) | undefined => {
    const operation = byName.get(name);
    if (operation === undefined) return undefined;
    return async ({ headers, form }) => {
      if (!sentFrom(headers, origin)) return undecided.untrustedOrigin();
      const action = {
        rid,
        actor: rules.browserIdOf(orElse(readLoginCookie(headers), issue.browserSecret)),
        presented: mapOption(readRequestCookie(headers, rid), rules.requestBindingOf),
      };
      const answer = await operation(action, orElse(form, () => noParameters));
      return pages.show(rid, answer.page, cookiesOf(headers, rid, answer), answer.notice);
    };
  };
};
