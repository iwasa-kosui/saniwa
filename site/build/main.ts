import { execFileSync } from "node:child_process";
import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { sessionModule } from "../../models/session/index.ts";
import { figuresOf, render } from "./render.ts";

const source = new URL("../public/", import.meta.url);
const output = new URL("../dist/", import.meta.url);
const trace = JSON.parse(readFileSync(new URL("../../generated/trace/session.json", import.meta.url), "utf8"));
const date = execFileSync("git", ["log", "-1", "--date=format-local:%Y年%-m月%-d日", "--format=%cd"], { cwd: import.meta.dirname, encoding: "utf8", env: { ...process.env, TZ: "Asia/Tokyo" } }).trim();

rmSync(output, { recursive: true, force: true });
cpSync(source, output, { recursive: true });
writeFileSync(new URL("index.html", output), render(readFileSync(new URL("index.html", source), "utf8"), figuresOf(trace, sessionModule.scopes, date)));
