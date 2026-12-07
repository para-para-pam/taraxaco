/** Preserve input order while limiting pending work and draining a failed batch. */
export async function mapInBatches<T, R>(
  items: readonly T[],
  batchSize: number,
  mapper: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  if (!Number.isInteger(batchSize) || batchSize < 1) {
    throw new RangeError("Batch size must be a positive integer.");
  }
  const results: R[] = [];
  for (let offset = 0; offset < items.length; offset += batchSize) {
    const batch = await Promise.allSettled(
      items
        .slice(offset, offset + batchSize)
        .map(async (item, index) => mapper(item, offset + index)),
    );
    for (const result of batch) {
      if (result.status === "rejected") throw result.reason;
      results.push(result.value);
    }
  }
  return results;
}
