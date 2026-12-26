const housePart = String.raw`[0-9]{1,6}(?:[ ]?[A-Za-z])?`;
// Bavarian fractional house numbers are distinct from compact slash numbers. Preserve the separator.
const halfHouse = String.raw`[0-9]{1,6} 1/2`;
const housePattern = `(?:${housePart}(?: *[-/–] *${housePart})?|${halfHouse})`;
const numberOnly = new RegExp(`^${housePattern}$`);
const streetAndNumber = new RegExp(`^(.+?)[,\\s]+(${housePattern})$`);

function streetKey(value: string) {
  return value.normalize("NFC").toLocaleLowerCase("de-DE")
    .replace(/ß/g, "ss").replace(/str\.(?=[.\s,]*$)/u, "strasse")
    .replace(/[\p{Pd}.,\s]+/gu, " ").trim()
    .replace(/(?:^| )str$/u, " strasse").replace(/ ?strasse$/u, " strasse").trim();
}

/** Accept a standalone house number or remove a duplicate, matching street.
 * Never infer a number from a different street or ambiguous text. */
export function normalizeDhlGermanHouseNumber(street: string | null, house: string | null): string | null {
  const cleanStreet = street?.trim() ?? "";
  const cleanHouse = house?.trim() ?? "";
  if (!cleanStreet || !cleanHouse) return null;
  if (numberOnly.test(cleanHouse)) return cleanHouse.replace(/–/g, "-");
  const parts = streetAndNumber.exec(cleanHouse);
  if (!parts) return null;
  const key = streetKey(cleanStreet);
  return key && key === streetKey(parts[1]) ? parts[2].replace(/–/g, "-") : null;
}
