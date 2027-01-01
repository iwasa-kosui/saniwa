export type CodePointRange = readonly [first: number, last: number];

const supplementaryPlanes: readonly CodePointRange[] = Array.from({ length: 16 }, (_, i): CodePointRange => [(i + 1) * 0x10000, (i + 1) * 0x10000 + 0xfffd]);

export const textRanges: readonly CodePointRange[] = [
  [0x20, 0x7e],
  [0xa0, 0x2027],
  [0x202f, 0x2065],
  [0x206a, 0xd7ff],
  [0xe000, 0xfdcf],
  [0xfdf0, 0xfffd],
  ...supplementaryPlanes,
];

export const multilineTextRanges: readonly CodePointRange[] = [[0x0a, 0x0a], ...textRanges];

export const blankRanges: readonly CodePointRange[] = [
  [0x09, 0x0d],
  [0x20, 0x20],
  [0x85, 0x85],
  [0xa0, 0xa0],
  [0x1680, 0x1680],
  [0x2000, 0x200a],
  [0x2028, 0x2029],
  [0x202f, 0x202f],
  [0x205f, 0x205f],
  [0x3000, 0x3000],
];

export const onlyWithin = (ranges: readonly CodePointRange[]): RegExp =>
  new RegExp(`^[${ranges.map(([first, last]) => `\\u{${first.toString(16)}}-\\u{${last.toString(16)}}`).join("")}]*$`, "u");
