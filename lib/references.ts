export const FIRST_POST_PUBLIC_NO = 100000;

export function isReferenceNumber(value: number, currentPublicNo: number, allowNewer = false) {
  return (
    Number.isSafeInteger(value) &&
    value >= FIRST_POST_PUBLIC_NO &&
    (allowNewer || value < currentPublicNo)
  );
}

/** Returns referenced treehole numbers in order of first appearance, without duplicates. */
export function extractReferencedPublicNos(
  content: string,
  currentPublicNo: number,
  excludePublicNo?: number,
  allowNewer = false
) {
  const seen = new Set<number>();
  const result: number[] = [];
  for (const part of content.split(/(\d+)/g)) {
    if (!/^\d+$/.test(part)) {
      continue;
    }
    const value = Number(part);
    if (value === excludePublicNo || !isReferenceNumber(value, currentPublicNo, allowNewer) || seen.has(value)) {
      continue;
    }
    seen.add(value);
    result.push(value);
  }
  return result;
}
