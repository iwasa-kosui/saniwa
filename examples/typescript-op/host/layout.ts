import { createHash } from "node:crypto";
import { html } from "./html.ts";
import type { Html } from "./html.ts";

const stylesheet = `
:root { color-scheme: light; --accent: #3f6475; --line: #7d8b91; }
* { box-sizing: border-box; }
body { margin: 0; padding: 48px 16px; background: #f6f7f7; color: #263238; font: 16px/1.6 system-ui, sans-serif; }
main { max-width: 400px; margin: 0 auto; padding: 32px; background: #ffffff; border: 1px solid #dde3e5; border-radius: 8px; }
h1 { margin: 0 0 24px; font-size: 20px; font-weight: 600; }
h2 { margin: 24px 0 12px; font-size: 16px; font-weight: 600; }
a { color: var(--accent); }
dl { margin: 0 0 24px; }
dt, label { display: block; font-size: 14px; color: #55656c; }
label { margin-top: 12px; }
dd { margin: 0 0 12px; overflow-wrap: anywhere; }
ul { margin: 0; padding-left: 20px; }
input, select { width: 100%; padding: 8px 12px; border: 1px solid var(--line); border-radius: 4px; font: inherit; }
select { background: #ffffff; }
input[readonly] { background: #f6f7f7; }
small { display: block; color: #55656c; }
button { width: 100%; margin-top: 12px; padding: 10px 16px; border: 1px solid var(--accent); border-radius: 4px; background: #ffffff; color: var(--accent); font: inherit; overflow-wrap: anywhere; cursor: pointer; }
button.quiet { border-color: transparent; }
button.primary { background: var(--accent); color: #ffffff; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.notice { margin: 0 0 24px; padding: 12px; border: 1px solid var(--line); border-radius: 4px; }
`;

export const stylesheetDigest = createHash("sha256").update(stylesheet).digest("base64");

export const layout = (title: string, content: readonly Html[]): Html => html`<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${stylesheet}</style>
</head>
<body>
<main>
<h1>${title}</h1>
${content}
</main>
</body>
</html>
`;
