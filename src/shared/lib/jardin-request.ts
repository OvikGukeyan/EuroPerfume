export function isJardinSameOrigin(headers: Headers, expectedOrigin: string): boolean {
  const site = headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin") return false;
  const origin = headers.get("origin");
  if (origin !== null) return origin === expectedOrigin;
  // Some browser flows omit Origin. Verify the same exact origin from the browser Referer.
  const referrer = headers.get("referer");
  if (!referrer) {
    const locale = headers.get("x-jardin-locale");
    // Fetch Metadata is set by the browser; this non-simple header is only sent by our JS.
    return site === "same-origin" && (locale === "ru" || locale === "de");
  }
  try { return new URL(referrer).origin === expectedOrigin; } catch { return false; }
}
