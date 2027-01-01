const satisfied = "制約を満たす構成です。";
const violated = "制約に違反するため、実装の段階でエラーになります。";

export const setUpConcept = (figure) => {
  const result = figure.querySelector(".concept-result");
  const slots = [...figure.querySelectorAll("[data-slot]")].map((element) => ({
    element,
    name: element.querySelector(".concept-name").textContent,
    options: [...element.querySelectorAll(".control")],
  }));
  const show = (selection) => {
    const broken = slots.filter(({ options }, index) => options[selection[index]].dataset.valid === "false");
    slots.forEach(({ element, options }, index) => {
      element.classList.toggle("is-broken", broken.some((slot) => slot.element === element));
      options.forEach((option, i) => option.setAttribute("aria-pressed", String(i === selection[index])));
    });
    figure.classList.toggle("is-broken", broken.length > 0);
    result.textContent = broken.length === 0 ? satisfied : `${broken.map(({ name }) => name).join("、")}: ${violated}`;
    return selection;
  };
  let selection = show(slots.map(() => 0));
  slots.forEach(({ element, options }, index) => {
    element.querySelector(".concept-options").hidden = false;
    options.forEach((option, i) => option.addEventListener("click", () => {
      selection = show(selection.with(index, i));
    }));
  });
  result.hidden = false;
};
