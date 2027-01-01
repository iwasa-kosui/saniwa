import { boxIn, clearDots, toButton, travel } from "./ui.js";

const pathTo = { spec: ["spec"], dsl: ["spec", "dsl"], quint: ["spec", "dsl", "quint"], code: ["spec", "dsl", "code"] };

export const setUpPipeline = (figure, detail) => {
  const flow = figure.querySelector(".pipeline-flow");
  const nodes = new Map([...flow.querySelectorAll("[data-stage]")].map((node) => [node.dataset.stage, toButton(node)]));
  const panels = [...detail.querySelectorAll("[data-panel]")];
  const live = detail.querySelector("[data-live]");
  const wide = window.matchMedia("(min-width: 40rem)");
  let turn = 0;

  const legs = (stage) => {
    const across = wide.matches;
    const box = (key) => boxIn(flow, nodes.get(key));
    const spec = box("spec");
    const dsl = box("dsl");
    const first = across ? [[spec.right, spec.cy], [dsl.left, dsl.cy]] : [[spec.cx, spec.bottom], [dsl.cx, dsl.top]];
    if (stage === "spec") return [];
    if (stage === "dsl") return [first];
    const branches = flow.querySelector(".branches");
    const arm = parseFloat(getComputedStyle(branches)[across ? "paddingLeft" : "paddingTop"]);
    const end = box(stage);
    const second = across
      ? [[dsl.right, dsl.cy], [end.left - arm, dsl.cy], [end.left - arm, end.cy], [end.left, end.cy]]
      : [[dsl.cx, dsl.bottom], [dsl.cx, end.top - arm], [end.cx, end.top - arm], [end.cx, end.top]];
    return [first, second];
  };

  const select = async (stage, animate) => {
    const current = ++turn;
    const path = pathTo[stage];
    for (const [key, node] of nodes) {
      node.classList.toggle("is-on", path.includes(key));
      node.setAttribute("aria-pressed", String(key === stage));
    }
    for (const link of flow.querySelectorAll("[data-link]")) {
      link.classList.toggle("is-on", path.indexOf(link.dataset.link) >= 0 && path.indexOf(link.dataset.link) < path.length - 1);
    }
    for (const panel of panels) panel.classList.toggle("is-shown", panel.dataset.panel === stage);
    clearDots(flow);
    if (!animate) return;
    live.textContent = detail.querySelector(`[data-panel="${stage}"] .panel-text`).textContent;
    const segments = legs(stage);
    for (const points of segments) {
      if (current !== turn || !(await travel(flow, points, 600 / segments.length))) return;
    }
  };

  for (const [key, node] of nodes) node.addEventListener("click", () => select(key, true));
  detail.querySelector(".panels").classList.add("swap");
  figure.classList.add("is-enhanced");
  detail.classList.add("is-enhanced");
  select("dsl", false);
};
