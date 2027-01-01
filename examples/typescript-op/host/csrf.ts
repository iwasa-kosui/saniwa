export const sentFrom = (headers: Headers, origin: string): boolean => headers.get("origin") === origin;

const navigationDestinations: ReadonlySet<string | null> = new Set([null, "document", "iframe"]);

export const sentByNavigation = (headers: Headers): boolean => navigationDestinations.has(headers.get("sec-fetch-dest"));
