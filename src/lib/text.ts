// Lower case without Vietnamese marks, so "nguyen" finds "Nguyễn".
export const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();

// Does any of the fields contain the search text? `query` is what the user typed.
export function matches(query: string, ...fields: string[]): boolean {
  const q = fold(query.trim());
  return q === "" || fields.some((f) => fold(f).includes(q));
}
