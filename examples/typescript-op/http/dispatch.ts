import type { Option } from "../../../generated/typescript/runtime.ts";
import { readIncoming } from "./incoming.ts";
import type { Incoming } from "./incoming.ts";
import { undecided } from "./undecided.ts";

export type Handler = (request: Request) => Promise<Response>;
export type Handle = (incoming: Incoming) => Promise<Response>;
export type Methods = ReadonlyMap<string, Handle>;

export const createDispatcher = (methodsAt: (path: string) => Option<Methods>, reportError: (error: unknown) => void): Handler => {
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
      if (!request.signal.aborted) reportError(error);
      return undecided.internalError();
    }
  };
};
