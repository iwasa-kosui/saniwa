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

const whiteSpaceRangesUnicode18_0_0: readonly CodePointRange[] = [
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

const defaultIgnorableRangesUnicode18_0_0: readonly CodePointRange[] = [
  [0xad, 0xad],
  [0x34f, 0x34f],
  [0x61c, 0x61c],
  [0x115f, 0x1160],
  [0x17b4, 0x17b5],
  [0x180b, 0x180f],
  [0x200b, 0x200f],
  [0x202a, 0x202e],
  [0x2060, 0x206f],
  [0x3164, 0x3164],
  [0xfe00, 0xfe0f],
  [0xfeff, 0xfeff],
  [0xffa0, 0xffa0],
  [0xfff0, 0xfff8],
  [0x1bca0, 0x1bca3],
  [0x1d173, 0x1d17a],
  [0xe0000, 0xe0fff],
];

const otherBlankRangesUnicode18_0_0: readonly CodePointRange[] = [
  [0x2800, 0x2800],
  [0x13441, 0x13442],
];

export const blankRanges: readonly CodePointRange[] = [
  ...whiteSpaceRangesUnicode18_0_0,
  ...defaultIgnorableRangesUnicode18_0_0,
  ...otherBlankRangesUnicode18_0_0,
];

export const onlyWithin = (ranges: readonly CodePointRange[]): RegExp =>
  new RegExp(`^[${ranges.map(([first, last]) => `\\u{${first.toString(16)}}-\\u{${last.toString(16)}}`).join("")}]*$`, "u");
