export const sentFrom = (headers: Headers, origin: string): boolean => headers.get("origin") === origin;
