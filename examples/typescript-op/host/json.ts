export type JsonMembers = ReadonlyMap<string, unknown>;

export const membersOf = (value: unknown): JsonMembers =>
  new Map<string, unknown>(typeof value === "object" && value !== null ? Object.entries(value) : []);

export const parseMembers = (text: string): JsonMembers => {
  try {
    return membersOf(JSON.parse(text));
  } catch {
    return new Map();
  }
};
