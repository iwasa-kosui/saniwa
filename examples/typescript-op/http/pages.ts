import type { Option } from "../../../generated/typescript/runtime.ts";
import { successStatus } from "../../../generated/typescript/session.ts";
import type { ErrorPage, RequestId } from "../../../generated/typescript/session.ts";
import type { BrowserPage } from "../execution/browser.ts";
import type { Notice, Views } from "../host/views.ts";
import { htmlResponse, redirectResponse } from "./responses.ts";

export const createPages = (views: Views) => {
  const error = (page: ErrorPage, cookies: readonly string[] = []): Response => htmlResponse(page.status, views.error(page.reason), cookies);
  return {
    error,
    show: (rid: RequestId, page: BrowserPage, cookies: readonly string[], notice: Option<Notice>): Response => {
      switch (page.kind) {
        case "Interact":
          return htmlResponse(page.value.status, views.interaction(rid, page.value, notice), cookies);
        case "ConfirmContinuation":
          return htmlResponse(successStatus, views.continuation(rid, page.value), cookies);
        case "Redirect":
          return redirectResponse(page.value, cookies);
        case "ShowError":
          return error(page.value, cookies);
      }
    },
  };
};

export type Pages = ReturnType<typeof createPages>;
