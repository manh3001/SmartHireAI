/** Serializes JSON-LD for a <script> element. Escaping "<" stops user text such as "</script>" from ending it. */
export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
