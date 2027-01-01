import { RedirectUri, ServerUri } from "../../../generated/typescript/session.ts";

export const conformanceIssuer = ServerUri.from("https://host.docker.internal:9443");
export const conformancePort = 9443;
export const redirectUri = RedirectUri.from("https://localhost.emobix.co.uk:8443/test/a/saniwa-basic-op/callback");
