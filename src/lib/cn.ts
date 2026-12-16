/** Joins class names, skipping anything falsy. */
export const cn = (...names: (string | false | null | undefined)[]): string => names.filter(Boolean).join(' ');
