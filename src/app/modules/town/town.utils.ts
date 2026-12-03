/** "N'Zérékoré" → "nzerekore": the same town however it is typed (accents, case, spaces, punctuation) */
export const townKey = (name: string) =>
  name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
