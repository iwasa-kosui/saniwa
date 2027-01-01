import { writeFileSync } from "node:fs";
import { explore, render } from "./explore.ts";

writeFileSync(new URL("../public/simulation.js", import.meta.url), render(explore()));
