/** "Ocean Blue!" as an id: "ocean-blue". */
export const toSlug = (text: string): string =>
  text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
    .replace(/-+$/, '');

/** A darker shade of the same colour, for ribs and lining until somebody picks one. */
export const trimOf = (hex: string): string =>
  `#${[1, 3, 5]
    .map((at) =>
      Math.round(parseInt(hex.slice(at, at + 2), 16) * 0.62)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
