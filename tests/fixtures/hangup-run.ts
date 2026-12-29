import { runGrouped } from "../../src/cli/process.ts";

const pidFile = process.argv[2] ?? "";

await runGrouped("sh", ["-c", `echo $$ > '${pidFile}'; exec sleep 120`], { timeoutMs: 120_000 });
