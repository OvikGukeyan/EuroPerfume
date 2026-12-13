"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { Link } from "@/src/i18n/navigation";
import { useCartStore } from "@/src/shared/store/cart";
import { quizOptions, type Answers, type Pick } from "@/src/shared/lib/fragrance-quiz";
import { quizCopy } from "./fragrance-quiz-copy";
import css from "./fragrance-quiz.module.css";

type Reply = {status:"ok"|"no-match"; picks:Pick[]; totalCents:number|null};
const examples = [
  ["Atkinsons","Shine Despite Everything","/newsletter/dec-2026/atkinsons-shine-despite-everything.webp"],
  ["Dries Van Noten","Fleur du Mal","/newsletter/dec-2026/dries-van-noten-fleur-du-mal-alpha.webp"],
  ["Clive Christian","Hedonistic","/newsletter/dec-2026/hedonistic.webp"],
  ["Orto Parisi","Seminalis","/assistant-bottle-photos/orto-parisi-seminalis.webp"],
] as const;
const mockFrames = [
  {tones:["warm","fresh"], selected:0, order:[0,1,2]},
  {tones:["fresh","woody"], selected:1, order:[1,3,2]},
  {tones:["woody","floral"], selected:1, order:[3,0,1]},
] as const;
const fields = ["character","occasion","trail"] as const;
type Note = NonNullable<Answers["likes"]>[number];

export function FragranceQuiz() {
  const language = useLocale() === "ru" ? "ru" : "de";
  const t = quizCopy[language];
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const preferenceDemo = useRef<HTMLDivElement>(null);
  const selectionDemo = useRef<HTMLDivElement>(null);
  // Start each short, decorative sequence only when the corresponding card comes into view.
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) entry.target.toggleAttribute("data-in-view",entry.intersectionRatio >= .45);
    }, { threshold: [.45] });
    for (const node of [preferenceDemo.current,selectionDemo.current]) if (node) observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const mood = {warm:t.mock[1],fresh:t.mock[2],woody:language==="ru"?"Древесный":"Holzig",floral:language==="ru"?"Цветочный":"Blumig"};
  const [step,setStep] = useState(0);
  const [values,setValues] = useState<Partial<Answers>>({});
  const [reply,setReply] = useState<Reply|null>(null);
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState(false);
  const [adding,setAdding] = useState(false);
  const lock = useRef(false);
  const [added,setAdded] = useState<ReadonlySet<number>>(new Set());
  const [notice,setNotice] = useState("");
  const addItem = useCartStore(s=>s.addCartItem);
  const money = (cents:number) => new Intl.NumberFormat(language==="ru"?"ru-RU":"de-DE",{style:"currency",currency:"EUR"}).format(cents/100);
  const focusTitle = () => requestAnimationFrame(()=>title.current?.focus());
  const go = (n:number) => { setStep(n); setError(false); focusTitle(); };
  const open = () => { dialog.current?.showModal(); focusTitle(); };
  const close = () => dialog.current?.close();
  const reset = () => { setValues({}); setNotice(""); setReply(null); go(0); };
  function toggle(field:"likes"|"avoids", note:Note) {
    setValues(a=>{
      const other = field === "likes" ? "avoids" : "likes";
      const arr = a[field] ?? [];
      if (arr.includes(note)) return {...a,[field]:arr.filter(n=>n!==note)};
      if (arr.length >= 3) return a;
      return {...a,[field]:[...arr,note],[other]:a[other]?.filter(n=>n!==note)};
    });
  }
  async function submit() {
    if (lock.current || loading) return;
    lock.current=true; setLoading(true); setError(false); setNotice("");
    try {
      const r=await fetch("/api/fragrance-quiz",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(values)});
      if (!r.ok) throw new Error();
      const data:Reply=await r.json();
      if (data.status!=="ok" && data.status!=="no-match") throw new Error();
      setReply(data); go(4);
    } catch {setError(true);}
    finally { lock.current=false; setLoading(false); }
  }
  async function add(picks:Pick[]) {
    if (lock.current) return;
    const pending = picks.filter(p=>!added.has(p.id));
    if (!pending.length) return;
    lock.current=true; setAdding(true); setNotice("");
    try {
      for (const p of pending) {
        await addItem({productId:p.purchaseProductId,volume:2,packCount:1});
        setAdded(current=>new Set([...current,p.id]));
      }
      setNotice(t.added);
      close();
      requestAnimationFrame(()=>document.dispatchEvent(new CustomEvent("europerfume:open-cart")));
    } catch { setNotice(t.addFail); }
    finally { lock.current=false; setAdding(false); }
  }

  return <section className={css.section} aria-labelledby={id+"title"} data-testid="fragrance-quiz-section">
    <div className={css.inner}>
      <header className={css.heading}><p>{t.kicker}</p><h2 id={id+"title"}>{t.title}</h2></header>
      <ol className={css.story}>
        {t.story.map(([headline,description],i)=><li className={css.row} key={headline}>
          <div className={css.copy}><h3><span>{i+1}.</span> {headline}</h3><p>{description}</p></div>
          {i===0 ? <div ref={preferenceDemo} className={`${css.art} ${css.preferences} ${css.demo}`} aria-hidden="true">
            <b>{t.mock[0]}</b>
            <div className={css.frames}>{mockFrames.map(({tones,selected},frame)=><div className={css.frame} key={frame}>
              {tones.map((tone,index)=><div className={`${css.tone} ${css[tone]}`} key={tone}><span>{mood[tone]}</span>{index===selected&&<i>✓</i>}</div>)}
            </div>)}</div>
          </div> : i===1 ? <div ref={selectionDemo} className={`${css.art} ${css.matches} ${css.demo}`} aria-hidden="true">
            <b>{t.mock[3]}</b>
            <div className={css.frames}>{mockFrames.map(({order},frame)=><div className={css.frame} key={frame}>
              {order.map(index=>{const [brand,name,image]=examples[index];return <div className={css.matchItem} key={name}><img src={image} alt="" loading="lazy" width="56" height="56"/><span><strong>{brand}</strong>{name}</span></div>;})}
            </div>)}</div>
          </div> : <div className={`${css.art} ${css.sample}`} aria-hidden="true">
            <b>{t.mock[4]}</b><div className={css.sampleStage}><img src="/fragrance-quiz/euro-perfume-atomizer.webp" alt="" width="600" height="360" loading="lazy"/></div>
          </div>}
        </li>)}
      </ol>
      <div className={css.action}>
        <button ref={trigger} className={css.primary} onClick={open} type="button" aria-haspopup="dialog">{t.cta}<span aria-hidden="true">→</span></button>
        <p>{t.foot}</p>
      </div>
    </div>

    <dialog ref={dialog} className={css.dialog} aria-labelledby={id+"question"}
      onCancel={event=>{if(adding) event.preventDefault();}}
      onClose={()=>trigger.current?.focus()}>
      <div className={css.panel}>
        <button className={css.close} type="button" aria-label={t.close} onClick={close} disabled={adding}>×</button>
        <p className={css.eyebrow}>{step<4 ? `${step+1} / 4 · EURO PERFUME` : "EURO PERFUME"}</p>
        <h2 tabIndex={-1} ref={title} id={id+"question"}>{step<4?t.steps[step]:t.results}</h2>
        {fields.map((field,index)=>step===index&&<div className={css.options} key={field}>
          {quizOptions[field].map(option=><button type="button" key={option} aria-pressed={values[field]===option}
            data-choice={option} onClick={()=>{setValues(a=>({...a,[field]:option}));go(step+1);}}>
            {(t[field] as Record<string,string>)[option]}
          </button>)}
        </div>)}
        {step===3&&<>
          <p className={css.subtle}>{t.optional}</p>
          {(["likes","avoids"] as const).map(field=><fieldset className={css.notes} key={field}>
            <legend>{t[field]}</legend><div>{quizOptions.notes.map(note=><button type="button" key={note}
              aria-pressed={Boolean(values[field]?.includes(note))} disabled={loading||((values[field]?.length ?? 0)>=3&&!values[field]?.includes(note))}
              onClick={()=>toggle(field,note)}>{t.notes[note]}</button>)}</div>
          </fieldset>)}
          {error&&<p role="alert" className={css.error}>{t.error}</p>}
          <button type="button" className={css.primary} onClick={()=>void submit()} disabled={loading}>{loading?t.loading:t.submit}</button>
          {loading&&<p role="status" className={css.subtle}>{t.loading}</p>}
        </>}
        {step===4&&reply&&<>
          {reply.status==="no-match"&&<p>{t.empty}</p>}
          <div className={css.results}>
            {reply.picks.map(p=><article key={p.id} className={css.product}>
              {p.image&&<img src={p.image} alt="" width="58" height="70"/>}
              <div><small>{p.role==="best"?t.exact:t[p.role]}</small><h3>{p.brand} · {p.name}</h3>
                <p>{[...new Set(p.reasons.map(r=>t.reason[r])), ...p.matchedNotes.map(n=>t.notes[n])].join(" · ")}</p>
                <Link href={`/product/${p.id}`}>{t.details}</Link>
              </div>
              <div><strong>{money(p.cents)}</strong><button type="button" disabled={adding||added.has(p.id)} onClick={()=>void add([p])}>{added.has(p.id)?t.added:t.try}</button></div>
            </article>)}
          </div>
          {reply.picks.filter(p=>!added.has(p.id)).length>1&&<button type="button" className={css.primary} onClick={()=>void add(reply.picks)} disabled={adding}>
            {t.all} · {money(reply.picks.filter(p=>!added.has(p.id)).reduce((acc,p)=>acc+p.cents,0))}
          </button>}
          {reply.picks.length>0&&<Link href="/delivery-and-payment" className={css.back}>{t.shipping}</Link>}
          {notice&&<p role="status" className={css.subtle}>{notice}</p>}
          <div className={css.utilities}><button type="button" disabled={adding} onClick={()=>go(0)}>{t.edit}</button>
            <button type="button" disabled={adding} onClick={reset}>{t.restart}</button></div>
        </>}
        {step>0&&step<4&&<button type="button" className={css.back} disabled={loading} onClick={()=>go(step-1)}>← {t.back}</button>}
      </div>
    </dialog>
  </section>;
}
