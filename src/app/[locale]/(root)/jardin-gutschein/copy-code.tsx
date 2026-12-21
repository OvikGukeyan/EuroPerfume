"use client";

import { Check, Copy } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AuthModal } from "@/src/shared/components/shared/modals/auth-modal/auth-modal";
import { copyJardinVoucherCode } from "@/src/shared/lib/jardin-copy";

export function CopyJardinCode({code, preview, signedIn, ru}: {
  code: string | null;
  preview: boolean;
  signedIn: boolean;
  ru: boolean;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [sample, setSample] = useState(false);
  const [auth, setAuth] = useState(false);
  const [result, setResult] = useState<"idle" | "copied" | "manual">("idle");

  useEffect(() => {
    if (preview && window.location.hash === "#test") setSample(true);
  }, [preview]);

  const sampleVisible = !code && sample;
  const value = code ?? (sampleVisible ? "TEST-JARDIN-15" : null);
  const copyLabel = ru ? "Скопировать промокод" : "Code kopieren";

  if (!value) {
    return signedIn ? (
      <p>{ru ? "В этом аккаунте нет активного промокода Jardin." : "In diesem Konto gibt es keinen aktiven Jardin-Gutschein."}</p>
    ) : (
      <div className="space-y-3">
        <p>{ru ? "Войдите в аккаунт, в котором получили промокод." : "Melde dich mit dem Kundenkonto an, in dem du den Gutschein erhalten hast."}</p>
        <button type="button" className="min-h-11 rounded-full bg-[#192a23] px-5 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#192a23]" onClick={() => setAuth(true)}>
          {ru ? "Войти" : "Anmelden"}
        </button>
        {auth && <AuthModal open initialMode="login" onClose={() => {
          setAuth(false);
          router.refresh();
        }} />}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-stretch rounded-lg border border-[#b2a794] bg-white text-[#192a23]">
        <input ref={input} aria-label={ru ? "Ваш промокод" : "Dein Gutscheincode"} readOnly value={value}
          onFocus={event => event.currentTarget.select()}
          className="min-h-12 min-w-0 flex-1 rounded-l-lg bg-transparent px-2 text-center font-mono text-[11px] min-[360px]:text-xs focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#192a23] sm:px-4 sm:text-base"/>
        <button className="grid min-h-12 min-w-12 place-items-center rounded-r-md border-l border-[#b2a794] hover:bg-[#ece8dd] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#192a23]"
          aria-label={copyLabel} title={copyLabel} type="button" onClick={async () => {
            setResult(await copyJardinVoucherCode(value, navigator.clipboard, () => {
              input.current?.focus();
              input.current?.select();
            }));
          }}>
          {result === "copied" ? <Check size={19} aria-hidden="true"/> : <Copy size={19} aria-hidden="true"/>}
        </button>
      </div>
      <p aria-live="polite" className="min-h-5 text-sm text-[#4f534b]">
        {result === "copied" ? (ru ? "Промокод скопирован." : "Der Code ist in deiner Zwischenablage.") :
          result === "manual" ? (ru ? "Промокод выделен. Выберите «Копировать» или нажмите Ctrl+C / ⌘C." : "Der Code ist markiert. Wähle „Kopieren“ oder drücke Strg+C / ⌘C.") :
          (ru ? "Можно также выделить и скопировать код вручную." : "Du kannst den Code auch manuell markieren und kopieren.")}
      </p>
      {sampleVisible && <p>{ru ? "Тестовый код. Не действует." : "Testcode. Nicht einlösbar."}</p>}
    </div>
  );
}
