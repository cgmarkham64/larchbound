/** A non-null, non-array object — e.g. a JSON object from a request body or a Mixed field. */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
