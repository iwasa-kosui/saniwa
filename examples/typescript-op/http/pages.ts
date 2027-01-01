import { none, some } from "../../../generated/typescript/runtime.ts";
import type { Option } from "../../../generated/typescript/runtime.ts";
import { successStatus } from "../../../generated/typescript/session.ts";
import type { ErrorPage, RequestId } from "../../../generated/typescript/session.ts";
import type { ThrottlePeriod } from "../domain/login-throttle.ts";
import type { BrowserPage } from "../execution/browser.ts";
import type { Notice, Views } from "../host/views.ts";
import { htmlResponse, redirectResponse } from "./responses.ts";
import { undecided } from "./undecided.ts";

export const createPages = (views: Views) => {
  const throttledBody = (rid: RequestId, page: BrowserPage, text: string) => {
    switch (page.kind) {
      case "Interact":
        return views.interaction(rid, page.value, some({ screen: page.value.screen.kind, text }));
      case "ConfirmContinuation":
        return views.continuation(rid, page.value, some(text));
      case "Redirect":
      case "ShowError":
        return views.throttled(text);
    }
  };
  const error = (page: ErrorPage, cookies: readonly string[] = []): Response => htmlResponse(page.status, views.error(page.reason), cookies);
  return {
    error,
    throttled: (rid: RequestId, page: BrowserPage, { text }: Notice, retryAfter: ThrottlePeriod): Response =>
      undecided.tooManyAttempts(throttledBody(rid, page, text), retryAfter),
    show: (rid: RequestId, page: BrowserPage, cookies: readonly string[], notice: Option<Notice>): Response => {
      switch (page.kind) {
        case "Interact":
          return htmlResponse(page.value.status, views.interaction(rid, page.value, notice), cookies);
        case "ConfirmContinuation":
          return htmlResponse(successStatus, views.continuation(rid, page.value, none()), cookies);
        case "Redirect":
          return redirectResponse(page.value, cookies);
        case "ShowError":
          return error(page.value, cookies);
      }
    },
  };
};

export type Pages = ReturnType<typeof createPages>;
