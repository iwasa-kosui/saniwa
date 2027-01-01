import { boxIn, clearDots, prefersStill, travel } from "./ui.js";

export const setUpEmbedding = (figure, excerpt) => {
  const flow = figure.querySelector(".embedding-flow");
  const items = [...flow.querySelectorAll("li")];
  const buttons = items.map((item) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = item.className;
    button.dataset.stage = item.dataset.stage;
    button.append(...item.childNodes);
    item.className = "";
    item.append(button);
    return button;
  });
  const notes = [...figure.querySelectorAll("[data-note]")];
  const lines = [...excerpt.querySelectorAll(".line")];
  const live = figure.querySelector("[data-live]");
  const wide = window.matchMedia("(min-width: 40rem)");

  const select = (stage, animate) => {
    const index = buttons.findIndex((button) => button.dataset.stage === stage);
    buttons.forEach((button, i) => {
      button.setAttribute("aria-pressed", String(i === index));
      items[i].classList.toggle("is-selected", i === index);
    });
    for (const note of notes) note.classList.toggle("is-shown", note.dataset.note === stage);
    const lit = lines.filter((line) => line.dataset.stage?.split(" ").includes(stage));
    excerpt.classList.toggle("is-focused", lit.length > 0);
    for (const line of lines) line.classList.toggle("is-lit", lit.includes(line));
    // scrollIntoView はページも動かすので、枠の中だけを動かす
    if (lit.length > 0) {
      excerpt.scrollTo({ top: lit[0].offsetTop - lit[0].offsetHeight * 2, left: 0, behavior: animate && !prefersStill() ? "smooth" : "auto" });
    }
    clearDots(flow);
    if (!animate) return;
    const note = notes.find((item) => item.dataset.note === stage);
    live.textContent = note.textContent.replace(note.querySelector(".case").textContent, "").trim();
    if (index === 0) return;
    const from = boxIn(flow, buttons[index - 1]);
    const to = boxIn(flow, buttons[index]);
    travel(flow, wide.matches ? [[from.right, from.cy], [to.left, to.cy]] : [[from.cx, from.bottom], [to.cx, to.top]], 500);
  };

  for (const button of buttons) button.addEventListener("click", () => select(button.dataset.stage, true));
  excerpt.classList.add("is-framed");
  figure.classList.add("is-enhanced");
  select("transition", false);
};
