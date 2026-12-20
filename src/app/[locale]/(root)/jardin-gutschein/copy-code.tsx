"use client";
import {useEffect,useRef,useState} from "react";

export function CopyJardinCode({code,preview}:{code:string|null;preview:boolean}) {
  const [sample,setSample]=useState(false);
  const [copied,setCopied]=useState(false);
  const input=useRef<HTMLInputElement>(null);
  useEffect(()=>{
    if (preview && window.location.hash==="#test") setSample(true);
  },[preview]);
  const value=sample ? "TEST-JARDIN-15" : code;
  if (!value) return <p>Melde dich mit dem Kundenkonto an, in dem du den Gutschein erhalten hast.</p>;
  return <div className="space-y-3">
    <input ref={input} aria-label="Dein Gutscheincode" readOnly value={value}
      onFocus={event=>event.target.select()} className="block w-full border bg-white p-3 text-center font-mono"/>
    <button className="w-full bg-[#192a23] px-4 py-3 text-white" type="button" onClick={async ()=>{
      try {
        await navigator.clipboard.writeText(value);
        setCopied(true);
      } catch {
        input.current?.focus();
        input.current?.select();
        setCopied(false);
      }
    }}>{copied ? "Code kopiert" : "Code kopieren"}</button>
    <p aria-live="polite">{copied ? "Der Code ist in deiner Zwischenablage." : "Du kannst den Code auch markieren und kopieren."}</p>
    {sample ? <p>Testcode. Nicht einlösbar.</p> : null}
  </div>;
}
