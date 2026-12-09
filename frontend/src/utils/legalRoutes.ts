export type LegalDocument = "terms" | "privacy";

export function legalDocumentFromHash(hash: string): LegalDocument | null {
  if (hash === "#terms") return "terms";
  if (hash === "#privacy") return "privacy";
  return null;
}
