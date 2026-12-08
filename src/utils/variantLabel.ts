/**
 * Customer-facing variant label. `Default` is an internal placeholder and a
 * single-variant product needs no option suffix at all; both should render
 * exactly like the pre-variant UI.
 */
export function displayVariantLabel(label?: string | null, activeVariantCount?: number): string {
  const trimmed = typeof label === "string" ? label.trim() : "";
  if (!trimmed) return "";
  if (trimmed.toLowerCase() === "default") return "";
  if (activeVariantCount !== undefined && activeVariantCount <= 1) return "";
  return trimmed;
}
