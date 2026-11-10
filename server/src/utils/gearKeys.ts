// Matching keys for the shared gear catalog: one entry per product, however
// people spell it ("Gossamer Gear Mariposa 60" vs "gossamergear mariposa-60").

const NON_ALPHANUMERIC = /[^a-z0-9]+/
// Names sharing at least this share of their combined words are probably one product.
const NEAR_DUPLICATE_OVERLAP = 0.5

/** Lowercased words, punctuation dropped. */
export function nameTokens(text: string): string[] {
  return text.toLowerCase().split(NON_ALPHANUMERIC).filter(Boolean)
}

/** Brand with spacing and punctuation dropped: "Gossamer Gear" and "GossamerGear" match. */
export function brandKey(brand: string): string {
  return nameTokens(brand).join('')
}

/** Unique per product, and what catalog search matches against: brand key, then the name's words. */
export function searchKey(brand: string, name: string): string {
  return [brandKey(brand), ...nameTokens(name)].join(' ')
}

/**
 * For two products of the same brand: one name's words contain the other's
 * ("Mariposa" / "Mariposa 60"), or they share at least half their words.
 */
export function isNearDuplicateName(a: string, b: string): boolean {
  const wordsA = new Set(nameTokens(a))
  const wordsB = new Set(nameTokens(b))
  if (wordsA.size === 0 || wordsB.size === 0) return false
  const shared = [...wordsA].filter((word) => wordsB.has(word)).length
  const combined = new Set([...wordsA, ...wordsB]).size
  return shared === Math.min(wordsA.size, wordsB.size) || shared / combined >= NEAR_DUPLICATE_OVERLAP
}
