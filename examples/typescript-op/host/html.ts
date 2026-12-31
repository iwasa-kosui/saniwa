const entities: ReadonlyMap<string, string> = new Map([
  ["&", "&amp;"],
  ["<", "&lt;"],
  [">", "&gt;"],
  ['"', "&quot;"],
  ["'", "&#39;"],
]);

const escape = (text: string): string => text.replace(/[&<>"']/gu, (character) => entities.get(character) ?? "");

export type Embedded = string | Html | readonly Html[];

const render = (value: Embedded): string => {
  if (typeof value === "string") return escape(value);
  return value instanceof Html ? value.toString() : value.map((item) => item.toString()).join("");
};

export class Html {
  readonly #text: string;
  private constructor(text: string) {
    this.#text = text;
  }
  static template(strings: TemplateStringsArray, values: readonly Embedded[]): Html {
    return new Html(strings.map((text, index) => `${text}${render(values[index] ?? "")}`).join(""));
  }
  toString(): string {
    return this.#text;
  }
}

export const html = (strings: TemplateStringsArray, ...values: readonly Embedded[]): Html => Html.template(strings, values);
