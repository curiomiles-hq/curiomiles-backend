export function stripDocumentMeta<T extends { id: string; createdAt?: string; updatedAt?: string }>(
  value: T,
): Omit<T, 'id' | 'createdAt' | 'updatedAt'> {
  const copy: Record<string, unknown> = { ...value };
  delete copy.id;
  delete copy.createdAt;
  delete copy.updatedAt;
  return copy as Omit<T, 'id' | 'createdAt' | 'updatedAt'>;
}
