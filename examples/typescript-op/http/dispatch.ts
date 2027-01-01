import { none } from "../../../generated/typescript/runtime.ts";
import type { Option } from "../../../generated/typescript/runtime.ts";
import type { RequestSource } from "../domain/request-source.ts";
import type { ResponseProtection } from "../domain/response-protection.ts";
import { isPreflight, preflightResponse, withCors } from "./cors.ts";
import type { CorsPolicy } from "./cors.ts";
import { readIncoming } from "./incoming.ts";
import type { Incoming } from "./incoming.ts";
import { withSecurityHeaders } from "./security-headers.ts";
import { undecided } from "./undecided.ts";

export type Handler = (request: Request, source: RequestSource) => Promise<Response>;
export type Handle = (incoming: Incoming) => Promise<Response>;
export type Methods = ReadonlyMap<string, Handle>;

export const createDispatcher = (
  methodsAt: (path: string) => Option<Methods>,
  reportError: (error: unknown) => void,
  corsAt: (path: string) => Option<CorsPolicy> = () => none(),
  protection?: ResponseProtection,
): Handler => {
  const guarded = async (request: Request, respond: () => Promise<Response>): Promise<Response> => {
    try {
      return await respond();
    } catch (error) {
      if (!request.signal.aborted) reportError(error);
      return undecided.internalError();
    }
  };

  const dispatch = async (request: Request, source: RequestSource, url: URL, methods: Methods): Promise<Response> => {
    const handle = methods.get(request.method);
    if (handle === undefined) return undecided.methodNotAllowed([...methods.keys()]);
    const incoming = await readIncoming(request, url, source);
    return incoming.kind === "Some" ? handle(incoming.value) : undecided.tooLarge();
  };

  const respond = async (request: Request, source: RequestSource): Promise<Response> => {
    const url = new URL(request.url);
    const methods = methodsAt(url.pathname);
    if (methods.kind === "None") return undecided.notFound();
    const cors = corsAt(url.pathname);
    if (cors.kind === "None") return dispatch(request, source, url, methods.value);
    if (isPreflight(request)) return preflightResponse(cors.value, request.headers, methods.value);
    const response = await guarded(request, () => dispatch(request, source, url, methods.value));
    return withCors(cors.value, request.headers, response);
  };

  return async (request, source) => withSecurityHeaders(await guarded(request, () => respond(request, source)), protection);
};
