import { none, some } from "../../generated/typescript/runtime.ts";
import type { Option } from "../../generated/typescript/runtime.ts";
import { RequestId } from "../../generated/typescript/session.ts";
import type { ProviderConfig } from "./config.ts";
import { createBrowserOperations } from "./execution/browser.ts";
import { createClientOperations } from "./execution/client.ts";
import type { ProviderState } from "./execution/state.ts";
import { AccountDirectory } from "./host/accounts.ts";
import type { SigningKey } from "./host/keys.ts";
import { authenticate, hashPassword } from "./host/passwords.ts";
import { createIssuance } from "./host/random.ts";
import type { Random } from "./host/random.ts";
import { createViews } from "./host/views.ts";
import { createAuthorize } from "./http/authorize.ts";
import { readIncoming } from "./http/incoming.ts";
import type { Incoming } from "./http/incoming.ts";
import { createInteraction } from "./http/interaction.ts";
import { createDiscovery, createJwks } from "./http/metadata.ts";
import { createPages } from "./http/pages.ts";
import { createToken } from "./http/token.ts";
import { undecided } from "./http/undecided.ts";
import { createUserInfo } from "./http/userinfo.ts";
import type { Store } from "./store/memory.ts";

export type HandlerDependencies = {
  readonly config: ProviderConfig;
  readonly store: Store<ProviderState>;
  readonly signingKey: SigningKey;
  readonly random: Random;
  readonly reportError: (error: unknown) => void;
};

type Handle = (incoming: Incoming) => Promise<Response>;
type Methods = ReadonlyMap<string, Handle>;

const requestIdPattern = /^[A-Za-z0-9_-]{22}$/u;

export const createHandler = ({ config, store, signingKey, random, reportError }: HandlerDependencies): ((request: Request) => Promise<Response>) => {
  const { rules, issuer, baseUrl, endpoints, clientNames } = config;
  const issue = createIssuance(random);
  const unmatched = issue.unmatchedPassword();
  const accountOf = <T>(query: (directory: AccountDirectory) => T): T => store.read(({ directory }) => query(directory));

  const interactionPrefix = `${new URL(`${baseUrl}/interaction`).pathname}/`;
  const views = createViews(
    { client: (id) => clientNames.get(id), account: (id) => accountOf((directory) => AccountDirectory.get(directory, id).username) },
    (rid, operation) => `${interactionPrefix}${rid}/${operation}`,
  );
  const pages = createPages(views);
  const browserOperations = createBrowserOperations(rules, store, issue);
  const clientOperations = createClientOperations(rules, store, issue);

  const authorize = createAuthorize({
    rules,
    pages,
    issue,
    authorizationEndpoint: endpoints.authorization,
    operations: browserOperations,
    readHint: (text) => signingKey.readIdTokenHint(text, issuer),
  });
  const interaction = createInteraction({
    rules,
    pages,
    issue,
    operations: browserOperations,
    origin: new URL(issuer).origin,
    authenticate: (username, password) => authenticate(accountOf((directory) => AccountDirectory.find(directory, username)), password, unmatched),
    hashPassword: (password) => hashPassword(password, issue.salt()),
  });
  const userInfo = createUserInfo(clientOperations);

  const routes: ReadonlyMap<string, Methods> = new Map<string, Methods>([
    [new URL(endpoints.authorization).pathname, new Map([["GET", authorize.get], ["POST", authorize.post]])],
    [new URL(endpoints.token).pathname, new Map([["POST", createToken(clientOperations, signingKey.signIdToken)]])],
    [new URL(endpoints.userInfo).pathname, new Map([["GET", userInfo], ["POST", userInfo]])],
    [new URL(endpoints.jwks).pathname, new Map([["GET", createJwks(signingKey.publicJwk)]])],
    [new URL(`${baseUrl}/.well-known/openid-configuration`).pathname, new Map([["GET", createDiscovery(rules.providerMetadata())]])],
  ]);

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

  const respond = async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    const methods = methodsAt(url.pathname);
    if (methods.kind === "None") return undecided.notFound();
    const handle = methods.value.get(request.method);
    if (handle === undefined) return undecided.methodNotAllowed([...methods.value.keys()]);
    const incoming = await readIncoming(request, url);
    return incoming.kind === "Some" ? handle(incoming.value) : undecided.tooLarge();
  };

  return async (request) => {
    try {
      return await respond(request);
    } catch (error) {
      reportError(error);
      return undecided.internalError();
    }
  };
};
