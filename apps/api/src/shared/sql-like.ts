export const escapeLikePattern = (text: string) =>
  text.replace(/[\\%_]/gu, (character) => `\\${character}`);

export const containsPattern = (text: string) => `%${escapeLikePattern(text)}%`;
