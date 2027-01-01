import type { Send } from "../../examples/typescript-op/client-app/provider.ts";
import { createDemo } from "../../examples/typescript-op/demo.ts";
import { systemRandom } from "../../examples/typescript-op/host/random.ts";
import type { Handler } from "../../examples/typescript-op/http/dispatch.ts";
import { int } from "../../generated/typescript/runtime.ts";
import { ServerUri } from "../../generated/typescript/session.ts";
import { formBody, loopback, pageOf } from "./example-op.ts";
import type { Page } from "./example-op.ts";

export const providerOrigin = "https://localhost:8443";
export const clientOrigin = "https://127.0.0.1:8444";

export const startDemo = async (intercept: (send: Send) => Send = (send) => send) => {
  let now = 1_800_000_000;
  const errors: unknown[] = [];
  const demo = await createDemo({
    issuer: ServerUri.from(providerOrigin),
    clientOrigin: ServerUri.from(clientOrigin),
    clock: () => int(now),
    random: systemRandom,
    reportError: (error) => errors.push(error),
    connect: (provider) => intercept((request) => provider(request, loopback)),
  });
  return {
    ...demo,
    provider: (request: Request) => demo.provider(request, loopback),
    client: (request: Request) => demo.client(request, loopback),
    errors,
    credentials: { username: demo.user.username, password: demo.user.password.reveal() },
    now: () => int(now),
    advance: (seconds: number) => { now += seconds; },
  };
};

export type RunningDemo = Awaited<ReturnType<typeof startDemo>>;

export type Visit = { readonly url: URL; readonly page: Page; readonly redirects: readonly URL[] };

export const claimsIn = ({ page }: Visit): ReadonlyMap<string, string> =>
  new Map([...page.body.matchAll(/<dt>([^<]*)<\/dt><dd>([^<]*)<\/dd>/gu)].map(([, name = "", value = ""]) => [name, value]));

type Handlers = { readonly provider: Handler; readonly client: Handler };
type Origins = { readonly provider: string; readonly client: string };

const origins: Origins = { provider: providerOrigin, client: clientOrigin };

export const createVisitor = ({ provider, client }: Handlers, at: Origins = origins, rewrite: (url: URL) => URL = (url) => url) => {
  const sites: ReadonlyMap<string, { readonly handler: Handler; readonly cookies: Map<string, string> }> = new Map([
    [at.provider, { handler: provider, cookies: new Map() }],
    [at.client, { handler: client, cookies: new Map() }],
  ]);
  const siteOf = (origin: string) => {
    const site = sites.get(origin);
    if (site === undefined) throw new Error(`到達できないオリジンです: ${origin}`);
    return site;
  };
  const visit = async (url: URL, init: RequestInit = {}, redirects: readonly URL[] = []): Promise<Visit> => {
    const { handler, cookies } = siteOf(url.origin);
    const headers = new Headers(init.headers);
    if (cookies.size > 0) headers.set("cookie", [...cookies].map(([name, value]) => `${name}=${value}`).join("; "));
    const response = await handler(new Request(url, { ...init, headers }), loopback);
    for (const cookie of response.headers.getSetCookie()) {
      const [pair = "", ...attributes] = cookie.split("; ");
      const separator = pair.indexOf("=");
      if (attributes.includes("Max-Age=0")) cookies.delete(pair.slice(0, separator));
      else cookies.set(pair.slice(0, separator), pair.slice(separator + 1));
    }
    const location = response.headers.get("location");
    if (location === null) return { url, page: await pageOf(response), redirects };
    const next = rewrite(new URL(location, url));
    return visit(next, {}, [...redirects, next]);
  };
  const submit = ({ url, page }: Visit, operation: string, fields: Readonly<Record<string, string>> = {}, origin: string = url.origin): Promise<Visit> => {
    const form = page.form(operation);
    const init = formBody({ ...form.fields, ...fields });
    return visit(new URL(form.action, url), { ...init, headers: { ...init.headers, origin } });
  };
  return { visit, submit, open: () => visit(new URL(at.client)), cookiesAt: (origin: string) => siteOf(origin).cookies };
};

export type Visitor = ReturnType<typeof createVisitor>;

export const logIn = async ({ credentials }: Pick<RunningDemo, "credentials">, visitor: Visitor, options: Readonly<Record<string, string>> = {}): Promise<Visit> => {
  const login = await visitor.submit(await visitor.open(), "login", options);
  const consent = await visitor.submit(login, "login", credentials);
  return visitor.submit(consent, "consent");
};
