import { none, some } from "../../generated/typescript/runtime.ts";
import type { Option } from "../../generated/typescript/runtime.ts";
import { RequestId } from "../../generated/typescript/session.ts";
import type { ProviderConfig } from "./config.ts";
import { createAccountOperations } from "./execution/account.ts";
import { createBrowserOperations } from "./execution/browser.ts";
import { createClientOperations } from "./execution/client.ts";
import type { ProviderState } from "./execution/state.ts";
import { createThrottleOperations } from "./execution/throttle.ts";
import { AccountDirectory } from "./host/accounts.ts";
import type { Clock } from "./host/clock.ts";
import type { SigningKey } from "./host/keys.ts";
import { authenticate, hashPassword } from "./host/passwords.ts";
import { createIssuance } from "./host/random.ts";
import type { Random } from "./host/random.ts";
import { createViews } from "./host/views.ts";
import { createAccount } from "./http/account.ts";
import { createAuthorize } from "./http/authorize.ts";
import { CorsPolicy } from "./http/cors.ts";
import { createDispatcher } from "./http/dispatch.ts";
import type { Handler, Methods } from "./http/dispatch.ts";
import { createInteraction } from "./http/interaction.ts";
import { createDiscovery, createJwks } from "./http/metadata.ts";
import { createPages } from "./http/pages.ts";
import { createToken } from "./http/token.ts";
import { createUserInfo } from "./http/userinfo.ts";
import { mapOption } from "./option.ts";
import type { Store } from "./store/memory.ts";
import type { ThrottleStore } from "./store/throttle.ts";

export type HandlerDependencies = {
  readonly config: ProviderConfig;
  readonly store: Store<ProviderState>;
  readonly throttleStore: ThrottleStore;
  readonly signingKey: SigningKey;
  readonly clock: Clock;
  readonly random: Random;
  readonly reportError: (error: unknown) => void;
};

const requestIdPattern = /^[A-Za-z0-9_-]{22}$/u;

export const createHandler = ({ config, store, throttleStore, signingKey, clock, random, reportError }: HandlerDependencies): Handler => {
  const { rules, issuer, baseUrl, endpoints, clientNames } = config;
  const issue = createIssuance(random);
  const unmatched = issue.unmatchedPassword();
  const accountOf = <T>(query: (directory: AccountDirectory) => T): T => store.read(({ directory }) => query(directory));

  const origin = new URL(issuer).origin;
  const accountPath = new URL(`${baseUrl}/account`).pathname;
  const interactionPrefix = `${new URL(`${baseUrl}/interaction`).pathname}/`;
  const views = createViews(
    { client: (id) => clientNames.get(id), account: (id) => accountOf((directory) => mapOption(AccountDirectory.findById(directory, id), ({ username }) => username)) },
    (rid, operation) => `${interactionPrefix}${rid}/${operation}`,
    accountPath,
  );
  const pages = createPages(views);
  const browserOperations = createBrowserOperations(rules, store, issue, config.requestCapacity);
  const clientOperations = createClientOperations(rules, store, issue);
  const throttle = createThrottleOperations(config.loginThrottle, throttleStore, clock, issue.attemptId);

  const authorize = createAuthorize({
    rules,
    pages,
    issue,
    authorizationEndpoint: endpoints.authorization,
    operations: browserOperations,
    throttle,
    readHint: (text) => signingKey.readIdTokenHint(text, issuer),
  });
  const interaction = createInteraction({
    rules,
    pages,
    issue,
    operations: browserOperations,
    throttle,
    origin,
    authenticate: (username, password) => authenticate(accountOf((directory) => AccountDirectory.find(directory, username)), password, unmatched),
    hashPassword: (password) => hashPassword(password, issue.salt()),
  });
  const userInfo = createUserInfo(clientOperations);
  const account = createAccount({ rules, views, issue, origin, path: accountPath, operations: createAccountOperations(rules, store) });

  const tokenPath = new URL(endpoints.token).pathname;
  const userInfoPath = new URL(endpoints.userInfo).pathname;
  const jwksPath = new URL(endpoints.jwks).pathname;
  const discoveryPath = new URL(`${baseUrl}/.well-known/openid-configuration`).pathname;

  const routes: ReadonlyMap<string, Methods> = new Map<string, Methods>([
    [new URL(endpoints.authorization).pathname, new Map([["GET", authorize.get], ["POST", authorize.post]])],
    [tokenPath, new Map([["POST", createToken(clientOperations, signingKey.signIdToken)]])],
    [userInfoPath, new Map([["GET", userInfo], ["POST", userInfo]])],
    [jwksPath, new Map([["GET", createJwks(signingKey.publicJwk)]])],
    [discoveryPath, new Map([["GET", createDiscovery(rules.providerMetadata())]])],
    [accountPath, new Map([["GET", account.show], ["POST", account.logout]])],
  ]);

  const registeredOrigins = CorsPolicy.RegisteredOrigins(config.browserOrigins);
  const corsPolicies: ReadonlyMap<string, CorsPolicy> = new Map([
    [tokenPath, registeredOrigins],
    [userInfoPath, registeredOrigins],
    [jwksPath, CorsPolicy.AnyOrigin],
    [discoveryPath, CorsPolicy.AnyOrigin],
  ]);
  const corsAt = (path: string): Option<CorsPolicy> => {
    const policy = corsPolicies.get(path);
    return policy === undefined ? none() : some(policy);
  };

  const interactionAt = (path: string): Option<Methods> => {
    if (!path.startsWith(interactionPrefix)) return none();
    const [rid = "", operation = "", ...rest] = path.slice(interactionPrefix.length).split("/");
    if (!requestIdPattern.test(rid) || rest.length > 0) return none();
    const handle = interaction(RequestId.from(rid), operation);
    return handle === undefined ? none() : some(new Map([["POST", handle]]));
  };

  const methodsAt = (path: string): Option<Methods> => {
    const methods = routes.get(path);
    return methods === undefined ? interactionAt(path) : some(methods);
  };

  return createDispatcher(methodsAt, reportError, corsAt, config.protection);
};
