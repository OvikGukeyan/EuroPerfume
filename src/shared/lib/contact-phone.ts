import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/max";

const countries = new Set<string>(getCountries());
export const DEFAULT_PHONE_COUNTRY = "DE";

function explicitInternational(value: string) {
  const clean = value.trim();
  return clean.startsWith("+") || clean.startsWith("00");
}

/** Normalize only numbers with an explicit calling code or an explicitly selected
 * phone region. The shipping address never determines the phone number. */
export function normalizeContactPhone(value: unknown, region?: unknown): string | null {
  if (typeof value !== "string" || value.length > 64 || !/^\s*[+\d][\d\s().-]*\s*$/.test(value)) return null;
  let input = value.trim();
  if (input.startsWith("00")) input = "+" + input.slice(2);
  const country = typeof region === "string" && countries.has(region) ? region as CountryCode : undefined;
  if (!input.startsWith("+") && !country) return null;
  const number = parsePhoneNumberFromString(input, { defaultCountry: country, extract: false });
  if (!number?.isValid() || number.ext) return null;
  return number.number;
}

export function phoneInputFromSaved(value: string): { phone: string; country: string } {
  if (!value.trim()) return { phone: "", country: DEFAULT_PHONE_COUNTRY };
  if (!explicitInternational(value)) return { phone: value, country: "" };
  const canonical = normalizeContactPhone(value);
  const number = canonical ? parsePhoneNumberFromString(canonical) : undefined;
  // Some shared calling codes have no unique territory; retain the complete number.
  return number?.country
    ? { phone: number.nationalNumber, country: number.country }
    : { phone: value, country: "" };
}

export function contactPhoneCountries(locale: string) {
  const names = new Intl.DisplayNames([locale], { type: "region" });
  return getCountries().map(country => ({
    country, code: "+" + getCountryCallingCode(country),
    name: names.of(country) || country,
  })).sort((a,b) => a.name.localeCompare(b.name, locale));
}

/** The query may be a calling code (+49 or 0049), or part of a number.
 * Do not interpret old national numbers as having a particular country code. */
export function phoneMatchesSearch(phone: string, query: string): boolean {
  const q = query.trim();
  if (!q || !/^[+\d][\d\s().-]*$/.test(q)) return false;
  const needle = q.replace(/\D/g, "");
  if (!needle) return false;
  if (explicitInternational(q)) {
    const canonical = normalizeContactPhone(phone);
    return canonical !== null && canonical.startsWith("+" + (q.startsWith("00") ? needle.slice(2) : needle));
  }
  return phone.replace(/\D/g, "").includes(needle);
}
