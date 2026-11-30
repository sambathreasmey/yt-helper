/**
 * Cached Intl.NumberFormat instances.
 * Creating a formatter is slow compared with using one, and animated numbers format on every frame,
 * so each distinct (locale, options) pair is created once and reused.
 */
const cache = new Map<string, Intl.NumberFormat>();

export function getNumberFormat(locale: string, options: Intl.NumberFormatOptions = {}): Intl.NumberFormat {
  const key = `${locale}|${options.style ?? ""}|${options.currency ?? ""}|${options.minimumFractionDigits ?? ""}|${options.maximumFractionDigits ?? ""}`;
  let format = cache.get(key);
  if (!format) {
    format = new Intl.NumberFormat(locale, options);
    cache.set(key, format);
  }
  return format;
}

/** A number with an explicit sign and a real minus sign: "+1.25%", "−0.40%", "0.00%". */
export function formatSigned(value: number, locale: string, options: Intl.NumberFormatOptions = {}, suffix = ""): string {
  const sign = value > 0 ? "+" : value < 0 ? "\u2212" : "";
  return `${sign}${getNumberFormat(locale, options).format(Math.abs(value))}${suffix}`;
}
