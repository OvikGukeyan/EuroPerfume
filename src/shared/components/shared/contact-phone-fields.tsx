"use client";
import { useId, useMemo, type Ref } from "react";
import { Input } from "../ui/input";
import { contactPhoneCountries, phoneInputFromSaved } from "../../lib/contact-phone";

export function ContactPhoneFields({
  locale, country, phone, onCountryChange, onPhoneChange, onBlur, error, inputRef, optional = false,
}: {
  locale: string; country: string; phone: string;
  onCountryChange: (value: string) => void; onPhoneChange: (value: string) => void;
  onBlur?: () => void; error?: string; inputRef?: Ref<HTMLInputElement>; optional?: boolean;
}) {
  const id = useId();
  const ru = locale === "ru";
  const options = useMemo(() => contactPhoneCountries(locale), [locale]);
  const selected = options.find(option => option.country === country);
  const label = ru ? "Телефон" : "Telefonnummer";
  const countryLabel = ru ? "Код страны телефона" : "Telefon-Ländervorwahl";
  const help = ru ? "Выберите код вашего номера, даже если страна доставки другая." : "Wähle die Vorwahl deiner Telefonnummer, auch wenn das Lieferland ein anderes ist.";
  return (
    <div className="min-w-0">
      <div className="grid gap-2">
        <label htmlFor={id + "-country"} className="text-sm font-medium">{countryLabel}</label>
        <select id={id + "-country"} name="phoneCountry" value={country}
          onChange={event => onCountryChange(event.target.value)}
          className="h-12 w-full min-w-0 rounded-md border border-input bg-background px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <option value="">{ru ? "Выберите страну" : "Land auswählen"}</option>
          {options.map(option => <option key={option.country} value={option.country}>{option.name} {option.code}</option>)}
        </select>
        <label htmlFor={id + "-number"} className="text-sm font-medium">{label}{optional ? (ru ? " (необязательно)" : " (optional)") : ""}</label>
        <div className="flex items-center gap-2 min-w-0">
          {selected && <span aria-hidden="true" className="shrink-0 rounded-md border border-input bg-gray-50 px-3 leading-[46px] text-sm">{selected.code}</span>}
          <Input ref={inputRef} id={id + "-number"} name="phone" type="tel" inputMode="tel" autoComplete="tel-national" maxLength={64}
            className="h-12 min-w-0 text-base" value={phone} placeholder={ru ? "Номер телефона" : "Telefonnummer"}
            required={!optional} aria-invalid={Boolean(error)} aria-describedby={id + "-help" + (error ? " " + id + "-error" : "")}
            onChange={event => onPhoneChange(event.target.value)}
            onBlur={() => {
              if (/^\s*(\+|00)/.test(phone)) {
                const parsed = phoneInputFromSaved(phone);
                if (parsed.country) {
                  onCountryChange(parsed.country);
                  onPhoneChange(parsed.phone);
                }
              }
              onBlur?.();
            }} />
        </div>
      </div>
      <p id={id + "-help"} className="mt-2 text-xs leading-5 text-[#6d6d6d]">{help}</p>
      {error && <p id={id + "-error"} role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
