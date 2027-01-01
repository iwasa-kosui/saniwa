import type { Format } from "./ir.ts";

export type FormatDefinition = {
  readonly lengths: readonly number[];
  readonly matches: (value: string) => boolean;
};

const numberOf = (text: string): number | undefined => {
  let number = 0;
  for (const c of text) {
    const digit = "0123456789".indexOf(c);
    if (digit < 0) return undefined;
    number = number * 10 + digit;
  }
  return number;
};

const daysIn = (year: number, month: number): number => {
  if (month === 2) return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
};

const isBirthdate = (value: string): boolean => {
  if (value.length === 4) return (numberOf(value) ?? 0) >= 1;
  if (value.length !== 10 || value[4] !== "-" || value[7] !== "-") return false;
  const year = numberOf(value.slice(0, 4));
  const month = numberOf(value.slice(5, 7));
  const day = numberOf(value.slice(8));
  if (year === undefined || month === undefined || day === undefined) return false;
  return month >= 1 && month <= 12 && day >= 1 && day <= daysIn(year, month);
};

const isE164 = (value: string): boolean =>
  value.length >= 3 && value.length <= 16 && value[0] === "+" && value[1] !== "0" && numberOf(value.slice(1)) !== undefined;

export const formats: Readonly<Record<Format, FormatDefinition>> = {
  birthdate: { lengths: [4, 10], matches: isBirthdate },
  e164: { lengths: Array.from({ length: 14 }, (_, i) => i + 3), matches: isE164 },
};
