export const FIRST_POST_PUBLIC_NO = 100000;

export function isReferenceNumber(value: number, currentPublicNo: number) {
  return Number.isSafeInteger(value) && value >= FIRST_POST_PUBLIC_NO && value <= currentPublicNo;
}

/** Returns referenced treehole numbers in order of first appearance, without duplicates. */
export function extractReferencedPublicNos(content: string, currentPublicNo: number, excludePublicNo?: number) {
  const seen = new Set<number>();
  const result: number[] = [];
  for (const part of content.split(/(\d+)/g)) {
    if (!/^\d+$/.test(part)) {
      continue;
    }
    const value = Number(part);
    if (value === excludePublicNo || !isReferenceNumber(value, currentPublicNo) || seen.has(value)) {
      continue;
    }
    seen.add(value);
    result.push(value);
  }
  return result;
}
