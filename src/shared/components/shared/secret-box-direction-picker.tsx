"use client";

import { useId } from "react";
import { secretBoxDirectionLabel, secretBoxDirections, type SecretBoxDirection } from "../../lib/secret-box";

export function SecretBoxDirectionPicker({ value, onChange, locale }: {
  value: SecretBoxDirection | null;
  onChange: (value: SecretBoxDirection) => void;
  locale: string;
}) {
  const groupName = useId();
  return <fieldset className="my-3 min-w-0">
    <legend className="mb-2 text-sm font-medium text-neutral-800">
      {locale === "ru" ? "Направление бокса" : "Duftrichtung der Box"}
    </legend>
    <div className="flex flex-wrap gap-1.5">
      {secretBoxDirections.map(direction => <label key={direction} className="relative grow basis-auto">
        <input type="radio" name={groupName} value={direction} checked={value === direction}
          onChange={() => onChange(direction)} required className="peer sr-only" />
        <span className="flex min-h-11 cursor-pointer items-center justify-center rounded-full border border-neutral-300 px-1.5 py-1 text-center text-xs font-medium text-neutral-800 transition-colors hover:border-neutral-700 peer-checked:border-neutral-900 peer-checked:bg-neutral-900 peer-checked:text-white peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-neutral-900 sm:text-sm">
          {secretBoxDirectionLabel(direction, locale)}
        </span>
      </label>)}
    </div>
    <p className="mt-2 text-xs text-neutral-600">
      {locale === "ru" ? "Подберём 8 ароматов в выбранном направлении." : "Wir wählen 8 Düfte in dieser Richtung für dich aus."}
    </p>
  </fieldset>;
}
