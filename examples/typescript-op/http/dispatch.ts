import type { Option } from "../../../generated/typescript/runtime.ts";
import type { RequestSource } from "../domain/request-source.ts";
import { readIncoming } from "./incoming.ts";
import type { Incoming } from "./incoming.ts";
import { undecided } from "./undecided.ts";

export type Handler = (request: Request, source: RequestSource) => Promise<Response>;
export type Handle = (incoming: Incoming) => Promise<Response>;
export type Methods = ReadonlyMap<string, Handle>;

export const createDispatcher = (methodsAt: (path: string) => Option<Methods>, reportError: (error: unknown) => void): Handler => {
  const respond = async (request: Request, source: RequestSource): Promise<Response> => {
    const url = new URL(request.url);
    const methods = methodsAt(url.pathname);
    if (methods.kind === "None") return undecided.notFound();
    const handle = methods.value.get(request.method);
    if (handle === undefined) return undecided.methodNotAllowed([...methods.value.keys()]);
    const incoming = await readIncoming(request, url, source);
    return incoming.kind === "Some" ? handle(incoming.value) : undecided.tooLarge();
  };

  return async (request, source) => {
    try {
      return await respond(request, source);
    } catch (error) {
      if (!request.signal.aborted) reportError(error);
      return undecided.internalError();
    }
  };
};
