const framesOf = ({ stack = "", message }: Error): readonly string[] => {
  const start = stack.indexOf(message);
  return start < 0 ? [] : stack.slice(start + message.length).split("\n").filter((line) => /^\s+at /u.test(line));
};

export const describeError = (error: unknown): string => {
  if (!(error instanceof Error)) return "Error";
  const code = "code" in error && typeof error.code === "string" ? ` (${error.code})` : "";
  return [`${error.name}${code}`, ...framesOf(error)].join("\n");
};
