import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { bloodVersion } from "../../src/emit/blood/emit.ts";
import { constName, memberName, typeText } from "../../src/emit/blood/names.ts";
import type { Module, Ty, TypeDecl } from "../../src/ir/ir.ts";
import { externTable } from "./rust.ts";
import { requestLines } from "./wire.ts";
import type { Case } from "./wire.ts";

export type HarnessOptions = { readonly functions: readonly string[]; readonly types: readonly string[]; readonly configurable: readonly string[] };

const spelled = (t: Ty): string => {
  switch (t.kind) {
    case "bool":
    case "int":
      return t.kind;
    case "named":
      return t.name;
    case "set":
    case "list":
      return `${t.kind}_${mangled(t.elem)}`;
    case "map":
      return `map_${mangled(t.key)}_${mangled(t.value)}`;
    case "option":
      return `option_${mangled(t.inner)}`;
    case "result":
      return `result_${mangled(t.ok)}_${mangled(t.err)}`;
  }
};

const mangled = (t: Ty): string => {
  const name = spelled(t);
  return name.length <= 100 ? name : `nested_${createHash("sha256").update(name).digest("hex").slice(0, 32)}`;
};

const qualified = (t: Ty): string => {
  switch (t.kind) {
    case "bool":
    case "int":
      return typeText(t);
    case "named":
      return `session.${t.name}`;
    case "set":
      return `Set<${qualified(t.elem)}>`;
    case "list":
      return `Vec<${qualified(t.elem)}>`;
    case "map":
      return `Map<${qualified(t.key)}, ${qualified(t.value)}>`;
    case "option":
      return `Option<${qualified(t.inner)}>`;
    case "result":
      return `Result<${qualified(t.ok)}, ${qualified(t.err)}>`;
  }
};

const isSecret = (d: TypeDecl): boolean => d.kind === "string" && d.secret === true;
const textKinds: ReadonlySet<TypeDecl["kind"]> = new Set(["id", "string", "uri"]);
const inputOf: Readonly<Partial<Record<TypeDecl["kind"], string>>> = { id: "c.as_str()?", string: "c.as_str()?", uri: "c.as_str()?", bytes: "unhex(c)?", duration: "c.as_i64()?" };

const fails = "fails { std.json.Bad, BadInput }";
const block = (head: string, lines: readonly string[]): string => `${head} {\n${lines.map((l) => `    ${l}\n`).join("")}}\n`;

const parsedBy = (parse: string, input: string): string =>
  `match ${parse}(${input}) {\n        .Ok(value) => value.clone(),\n        .Err(error) => fail BadInput { reason: error.reason.clone() },\n    }`;

export const conversionsOf = (m: Module, o: HarnessOptions): string => {
  const declOf = (name: string): TypeDecl => {
    const d = m.types.find((t) => t.name === name);
    if (d === undefined) throw new Error(`型 ${name} がありません`);
    return d;
  };
  const converted = new Map<string, Ty>();
  const visit = (t: Ty): void => {
    if (converted.has(mangled(t))) return;
    converted.set(mangled(t), t);
    if (t.kind === "set" || t.kind === "list") visit(t.elem);
    if (t.kind === "map") [t.key, t.value].forEach(visit);
    if (t.kind === "option") visit(t.inner);
    if (t.kind === "result") [t.ok, t.err].forEach(visit);
    if (t.kind !== "named") return;
    const d = declOf(t.name);
    if (d.kind === "record") for (const f of d.fields) visit(f.ty);
    if (d.kind === "sum") for (const v of d.variants) if (v.payload !== undefined) visit(v.payload);
  };

  const functions = m.fns.filter((f) => o.functions.includes(f.name));
  const consts = m.consts.filter((c) => c.role === "fixed");
  for (const f of functions) [...f.params.map((p) => p.ty), f.returns].forEach(visit);
  for (const name of o.types) visit({ kind: "named", name: declOf(name).name });
  for (const c of consts) visit(c.ty);
  for (const r of m.ruleSets) visit({ kind: "named", name: r.ids });

  const conversion = ([name, t]: readonly [string, Ty]): string => {
    const read = (lines: readonly string[]): string => block(`fn read_${name}(c: std.json.Cursor) -> ${qualified(t)} ${fails}`, lines);
    const write = (lines: readonly string[]): string => block(`fn write_${name}(value: ${qualified(t)}) -> str`, lines);
    const variants = (all: readonly { readonly name: string; readonly payload?: Ty }[]): string => [
      read([
        "let tag = tag_of(c)?",
        ...all.map((v) => `if tag == "${v.name}" {\n        return .${v.name}${v.payload === undefined ? "" : `(read_${mangled(v.payload)}(c.field("value")?)?)`}\n    }`),
        'fail BadInput { reason: "構成子 $tag がありません" }',
      ]),
      write([
        `match value {\n${all.map((v) => `        ${v.payload === undefined ? `.${v.name} => bare("${v.name}"),` : `.${v.name}(payload) => tagged("${v.name}", write_${mangled(v.payload)}(payload)),`}\n`).join("")}    }`,
      ]),
    ].join("\n");
    switch (t.kind) {
      case "bool":
        return [read(["c.as_bool()?"]), write(['"$value"'])].join("\n");
      case "int":
        return [read([parsedBy("saniwa.Int.parse", "c.as_i64()?")]), write(['"${value.get()}"'])].join("\n");
      case "set":
        return [
          read([
            `let out: ${qualified(t)} = Set.new()`,
            'let items = c.field("set")?',
            `while items.next_elem()? is .Some(element) {\n        let _ = out.insert(read_${mangled(t.elem)}(element)?)\n    }`,
            "out",
          ]),
          write([
            "let out: Vec<str> = []",
            `for item in value.items_view() {\n        out.push(write_${mangled(t.elem)}(item))\n    }`,
            '"{\\"set\\":[${joined(out)}]}"',
          ]),
        ].join("\n");
      case "list":
        return [
          read([
            `let out: ${qualified(t)} = []`,
            'let items = c.field("list")?',
            `while items.next_elem()? is .Some(element) {\n        out.push(read_${mangled(t.elem)}(element)?)\n    }`,
            "out",
          ]),
          write([
            "let out: Vec<str> = []",
            `for item in value {\n        out.push(write_${mangled(t.elem)}(item))\n    }`,
            '"{\\"list\\":[${joined(out)}]}"',
          ]),
        ].join("\n");
      case "map":
        return [
          read([
            `let out: ${qualified(t)} = Map.new()`,
            'let items = c.field("map")?',
            `while items.next_elem()? is .Some(entry) {\n        out.insert(read_${mangled(t.key)}(entry.index(0)?)?, read_${mangled(t.value)}(entry.index(1)?)?)\n    }`,
            "out",
          ]),
          write([
            "let out: Vec<str> = []",
            `for key in value.keys_view() {\n        out.push("[\${write_${mangled(t.key)}(key)},\${write_${mangled(t.value)}(saniwa.map_at(value, key))}]")\n    }`,
            '"{\\"map\\":[${joined(out)}]}"',
          ]),
        ].join("\n");
      case "option":
        return [
          read(['if tag_of(c)? == "Some" {\n        return .Some(' + `read_${mangled(t.inner)}(c.field("value")?)?)\n    }`, ".None"]),
          write([`match value {\n        .Some(payload) => tagged("Some", write_${mangled(t.inner)}(payload)),\n        .None => bare("None"),\n    }`]),
        ].join("\n");
      case "result":
        return [
          read([`if tag_of(c)? == "Ok" {\n        return .Ok(read_${mangled(t.ok)}(c.field("value")?)?)\n    }`, `.Err(read_${mangled(t.err)}(c.field("value")?)?)`]),
          write([`match value {\n        .Ok(payload) => tagged("Ok", write_${mangled(t.ok)}(payload)),\n        .Err(payload) => tagged("Err", write_${mangled(t.err)}(payload)),\n    }`]),
        ].join("\n");
      case "named": {
        const d = declOf(t.name);
        switch (d.kind) {
          case "enum":
            return variants(d.members.map((x) => ({ name: x })));
          case "sum":
            return variants(d.variants);
          case "record":
            return [
              read([
                ...(d.fields.length === 0 ? [] : ['let record = c.field("record")?']),
                `session.${d.name} {\n${d.fields.map((f) => `        ${memberName(f.name)}: read_${mangled(f.ty)}(record.field("${f.name}")?)?,\n`).join("")}    }`,
              ]),
              write([
                "let out: Vec<str> = []",
                ...d.fields.map((f) => `out.push("\\"${f.name}\\":\${write_${mangled(f.ty)}(value.${memberName(f.name)})}")`),
                '"{\\"record\\":{${joined(out)}}}"',
              ]),
            ].join("\n");
          default: {
            const written = d.kind === "bytes"
              ? "hex(value.as_bytes())"
              : d.kind === "duration"
                ? '"${value.seconds().get()}"'
                : `quoted(value.${isSecret(d) ? "reveal" : "as_str"}())`;
            return [read([parsedBy(`session.${d.name}.parse`, inputOf[d.kind] ?? "")]), write([written])].join("\n");
          }
        }
      }
    }
  };

  const externs = m.externs.map((x) => {
    const [p] = x.params;
    const d = p?.ty.kind === "named" ? declOf(p.ty.name) : undefined;
    if (p === undefined || d === undefined || x.params.length !== 1 || !(textKinds.has(d.kind) || d.kind === "bytes")) {
      throw new Error(`外部関数 ${x.name} の引数が、文字列かバイト列の型の1つではありません`);
    }
    const result: Ty = x.failure === undefined ? x.returns : { kind: "result", ok: x.returns, err: x.failure };
    visit(result);
    const argument = "argument_";
    const key = d.kind === "bytes" ? `std.enc.hex_str(${argument}.as_bytes())` : `${argument}.${isSecret(d) ? "reveal" : "as_str"}()`;
    return {
      method: [
        `    fn ${memberName(x.name)}(e: Self, ${argument}: ${qualified(p.ty)}) -> ${qualified(result)} {`,
        `        match decode_${mangled(result)}(e.find("${x.name}", ${key})) {`,
        "            .Some(value) => value,",
        "            .None => {",
        "                assert false",
        `                session.Externs.${memberName(x.name)}(e, ${argument})`,
        "            }",
        "        }",
        "    }",
        "",
      ].join("\n"),
      result,
    };
  });
  const decoders = [...new Map(externs.map((x) => [mangled(x.result), x.result])).values()].map((t) =>
    block(`fn decode_${mangled(t)}(text: str) -> Option<${qualified(t)}>`, [
      `try {\n        Option<${qualified(t)}>.Some(read_${mangled(t)}(std.json.Cursor.new(std.bytes.of_str(text)))?)\n    } catch {\n        std.json.Bad { .. } => .None,\n        BadInput { .. } => .None,\n    }`,
    ]));

  const arms = (on: string, all: readonly string[], missing: string): string =>
    `match ${on} {\n${all.map((a) => `        ${a}\n`).join("")}        _ => fail BadInput { reason: "${missing}" },\n    }`;

  const calls = functions.map((f) =>
    block(`fn call_${f.name}(rules: session.Rules<Table>, args: std.json.Cursor) -> str ${fails}`, [
      ...f.params.map((p, i) => `let a${i} = read_${mangled(p.ty)}(args.index(${i})?)?`),
      `write_${mangled(f.returns)}(rules.${memberName(f.name)}(${f.params.map((_, i) => `a${i}`).join(", ")}))`,
    ]));

  const types = m.types.filter((d) => o.types.includes(d.name));
  const parses = types.filter((d) => inputOf[d.kind] !== undefined).map((d) => `"${d.name}" => "\${session.${d.name}.parse(${inputOf[d.kind]}).is_ok()}",`);
  const constants = consts.map((c) => `"${c.name}" => write_${mangled(c.ty)}(${o.configurable.includes(c.name) ? `rules.config().${memberName(c.name)}` : `session.${constName(c.name)}`}),`);
  const definitions = [...new Set(m.ruleSets.map((r) => r.ids))].map(
    (ids) => `"${ids}" => definition_${ids}(read_${ids}(c)?),`,
  );
  const described = [...new Set(m.ruleSets.map((r) => r.ids))].map((ids) =>
    block(`fn definition_${ids}(id: session.${ids}) -> str`, [
      `let found = session.${ids}.definition(id)`,
      'let severity = match found.severity {\n        .Violation => "Violation",\n        .Warning => "Warning",\n    }',
      '"[${quoted(found.constraint)},${quoted(found.title)},${quoted(found.field)},${quoted(severity)}]"',
    ]));
  const settings = consts
    .filter((c) => o.configurable.includes(c.name))
    .flatMap((c) => {
      if (c.ty.kind === "option") return [`"${c.name}" => {\n            config.${memberName(c.name)} = .None\n        }`];
      const d = c.ty.kind === "named" ? declOf(c.ty.name) : undefined;
      const parse = d?.kind === "duration" ? `session.${d.name}.parse` : c.ty.kind === "int" ? "saniwa.Int.parse" : undefined;
      return parse === undefined ? [] : [`"${c.name}" => {\n            config.${memberName(c.name)} = ${parsedBy(parse, "value").replaceAll("\n    ", "\n            ")}\n        }`];
    });

  return [
    "namespace harness\n",
    ...[...converted].map(conversion),
    `impl session.Externs for Table {\n${externs.map((x) => x.method).join("\n")}}\n`,
    ...decoders,
    ...calls,
    ...described,
    block(`fn call(rules: session.Rules<Table>, name: str, args: std.json.Cursor) -> str ${fails}`, [
      arms("name", functions.map((f) => `"${f.name}" => call_${f.name}(rules, args)?,`), "関数 $name がありません"),
    ]),
    block(`fn parses(name: str, c: std.json.Cursor) -> str ${fails}`, [arms("name", parses, "型 $name がありません")]),
    block(`fn constant(rules: session.Rules<Table>, name: str) -> str ${fails}`, [arms("name", constants, "定数 $name がありません")]),
    block(`fn definition(name: str, c: std.json.Cursor) -> str ${fails}`, [arms("name", definitions, "規則 $name がありません")]),
    block("fn configure(mut config: session.Config, name: str, value: i64) fails { BadInput }", [arms("name", settings, "設定 $name は変えられません")]),
  ].join("\n");
};

const environment = (cache: string): NodeJS.ProcessEnv => ({
  ...process.env,
  BLOOD_CACHE_DIR: path.join(cache, "blood"),
  XDG_CACHE_HOME: cache,
  BLOOD_OFFLINE: "1",
  BLOOD_THREADS: process.env["BLOOD_THREADS"] ?? "2",
  BLOOD_JOBS: process.env["BLOOD_JOBS"] ?? "2",
});

export const runBlood = (args: readonly string[], cwd: string, cache: string): string => {
  const r = spawnSync(process.env["SANIWA_BLOOD"] ?? "blood", args, { cwd, encoding: "utf8", maxBuffer: 2 ** 28, env: environment(cache) });
  if (r.error !== undefined) {
    throw new Error(`blood を実行できません。Blood ${bloodVersion} を用意し、PATH か環境変数 SANIWA_BLOOD で実行ファイルを指定してください: ${r.error.message}`);
  }
  if (r.status !== 0) throw new Error(`blood ${args.join(" ")} が失敗しました:\n${r.stderr.slice(0, 5000)}${r.stdout.slice(0, 5000)}`);
  return `${r.stdout}${r.stderr}`;
};

const writeFiles = (dir: string, files: ReadonlyMap<string, string>): void => {
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, content] of files) fs.writeFileSync(path.join(dir, name), content);
};

export type Settings = Readonly<Record<string, number>>;

export type Harness = {
  readonly log: string;
  readonly run: (cases: readonly Case[], settings?: Settings) => string;
  readonly ask: (requests: readonly object[], settings?: Settings) => string;
  readonly restarts: () => number;
};

const batchSize = 500;
const trapStatus = 101;

const workspace = `Workspace {\n    members: ["session", "harness"]\n    toolchain: "${bloodVersion}"\n}\n`;
const harnessPackage = 'Package {\n    name: "harness"\n    version: "0.0.0"\n    entry: "harness.main"\n    deps: [Dep { name: "saniwa-session" }]\n}\n';

export type Mode = "dev" | "release";

export const buildHarness = (dir: string, cache: string, files: ReadonlyMap<string, string>, m: Module, conversions: string, mode: Mode = "dev"): Harness => {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "workspace.blood"), workspace);
  writeFiles(path.join(dir, "session"), files);
  writeFiles(path.join(dir, "harness"), new Map([
    ["package.blood", harnessPackage],
    ["harness.blood", fs.readFileSync(path.join(import.meta.dirname, "blood-harness.blood"), "utf8")],
    ["conversions.blood", conversions],
  ]));
  const binary = path.join(dir, `harness-${mode}`);
  const log = runBlood(["build", "harness.main", `--${mode}`, "-o", binary], dir, cache);
  let restarts = 0;

  const execute = (input: string) => {
    const requests = path.join(dir, `requests-${mode}.jsonl`);
    fs.writeFileSync(requests, input);
    const stdin = fs.openSync(requests, "r");
    const r = spawnSync(binary, [], { stdio: [stdin, "pipe", "pipe"], encoding: "utf8", maxBuffer: 2 ** 30 });
    fs.closeSync(stdin);
    if (r.error !== undefined) throw r.error;
    return r;
  };

  const answered = (prelude: string, lines: readonly string[]): readonly string[] => {
    const found: string[] = [];
    while (found.length < lines.length) {
      const rest = lines.slice(found.length);
      const r = execute(prelude + rest.join(""));
      const responses = r.stdout.split("\n").filter((l) => l !== "");
      const fatal = responses.find((l) => l.startsWith('{"fatal"'));
      if (fatal !== undefined) throw new Error(`試験用のプログラムが入力を読めません: ${fatal}`);
      found.push(...responses);
      if (r.status === 0 && responses.length === rest.length) continue;
      const trap = /^blood trap: .*$/mu.exec(r.stderr)?.[0];
      if (r.status !== trapStatus || trap === undefined || responses.length >= rest.length) {
        throw new Error(`試験用のプログラムが失敗しました (${r.status ?? r.signal}、応答 ${responses.length}/${rest.length}): ${r.stderr.slice(0, 2000)}`);
      }
      found.push(JSON.stringify({ error: trap }));
      restarts += 1;
    }
    return found;
  };

  const settingLines = (settings: Settings): string => Object.entries(settings).map(([setting, value]) => `${JSON.stringify({ setting, value })}\n`).join("");

  return {
    log,
    run: (cases, settings = {}) => {
      const out: string[] = [];
      for (let from = 0; from < cases.length; from += batchSize) {
        const batch = cases.slice(from, from + batchSize);
        const lines = requestLines(batch).split("\n").filter((l) => l !== "").map((l) => `${l}\n`);
        out.push(...answered(externTable(m, batch) + settingLines(settings), lines));
      }
      return out.join("\n");
    },
    ask: (requests, settings = {}) => answered(externTable(m, []) + settingLines(settings), requests.map((r) => `${JSON.stringify(r)}\n`)).join("\n"),
    restarts: () => restarts,
  };
};
