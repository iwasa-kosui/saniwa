import { boxIn, clearDots, travel } from "./ui.js";

export const setUpFunctionFigure = (figure) => {
  const choices = figure.querySelector(".segmented");
  const buttons = [...choices.querySelectorAll("[data-case]")];
  const results = [...figure.querySelectorAll("[data-result]")];
  const flow = figure.querySelector(".function-flow");
  const inputs = [...flow.querySelectorAll(".join > .node")];
  const outputs = [...flow.querySelectorAll("[data-out]")];
  const main = flow.querySelector(".node-main");
  const live = figure.querySelector("[data-live]");
  const wide = window.matchMedia("(min-width: 40rem)");
  let turn = 0;

  const arm = (selector, side) => parseFloat(getComputedStyle(flow.querySelector(selector))[side]);

  const into = (input) => {
    const a = boxIn(flow, input);
    const b = boxIn(flow, main);
    if (wide.matches) {
      const bus = a.right + arm(".join", "paddingRight");
      return [[a.right, a.cy], [bus, a.cy], [bus, b.cy], [b.left, b.cy]];
    }
    const bus = a.bottom + arm(".join", "paddingBottom");
    return [[a.cx, a.bottom], [a.cx, bus], [b.cx, bus], [b.cx, b.top]];
  };

  const outOf = (output) => {
    const a = boxIn(flow, main);
    const b = boxIn(flow, output);
    if (wide.matches) {
      const bus = b.left - arm(".function-flow .split", "paddingLeft");
      return [[a.right, a.cy], [bus, a.cy], [bus, b.cy], [b.left, b.cy]];
    }
    const bus = b.top - arm(".function-flow .split", "paddingTop");
    return [[a.cx, a.bottom], [a.cx, bus], [b.cx, bus], [b.cx, b.top]];
  };

  const select = async (key, animate) => {
    const current = ++turn;
    const result = results.find((item) => item.dataset.result === key);
    const returned = result.dataset.returns.split(" ");
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.case === key));
    for (const item of results) item.classList.toggle("is-shown", item === result);
    for (const output of outputs) output.classList.toggle("is-returned", returned.includes(output.dataset.out));
    clearDots(flow);
    figure.classList.toggle("is-flowing", animate);
    if (!animate) return;
    live.textContent = [...result.childNodes]
      .filter((node) => !(node instanceof Element && node.classList.contains("case")))
      .map((node) => node.textContent)
      .join("")
      .trim();
    await Promise.all(inputs.map((input) => travel(flow, into(input), 350)));
    if (current !== turn) return;
    await Promise.all(outputs.filter((output) => returned.includes(output.dataset.out)).map((output) => travel(flow, outOf(output), 350)));
    if (current === turn) figure.classList.remove("is-flowing");
  };

  for (const button of buttons) button.addEventListener("click", () => select(button.dataset.case, true));
  choices.hidden = false;
  figure.classList.add("is-enhanced");
  select("unused", false);
};
