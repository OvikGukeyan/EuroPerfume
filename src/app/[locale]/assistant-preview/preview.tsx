'use client';
import {FormEvent,useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {ArrowUp,ArrowUpRight, MessageCircle, RotateCcw, Sparkles} from 'lucide-react';
import type {Answer,Language} from '@/src/shared/lib/store-assistant';

const store='https://euro-perfume-inky.vercel.app';

export function AssistantPreview({language}:{language:Language}) {
  const [lines,setLines]=useState<({user:string}|{bot:Answer})[]>([]);
  const [question,setQuestion]=useState('');
  const [busy,setBusy]=useState(false);
  const [support,setSupport]=useState(false);
  const [supportNote,setSupportNote]=useState('');
  const [simulated,setSimulated]=useState(false);
  const bottom=useRef<HTMLDivElement>(null);
  const history=useRef('');
  const pending=useRef(false);
  const t=(ru:string,de:string)=>language==='ru'?ru:de;
  const href=(path:string)=>path.startsWith('/')?store+path:`${store}/${language}/${path}`;
  const ideas=language==='ru'?['Древесный с инжиром без ванили, 5 мл до 25 €','Что есть от Кентена Биша?','Какие ноты у Fleur du Mal?','Где посылка #10026?','Сколько стоит доставка?','Написать в поддержку']
  :['Holziger Duft mit Feige ohne Vanille, 5 ml bis 25 €','Was ist von Quentin Bisch auf Lager?','Welche Noten hat Fleur du Mal?','Wo ist mein Paket #10026?','Was kostet der Versand?','Support kontaktieren'];
  useEffect(()=>{if(lines.length)bottom.current?.scrollIntoView({block:'end'});},[lines,busy]);
  async function ask(raw:string) {
    const q=raw.trim(); if(!q||pending.current)return;
    pending.current=true;
    setLines(x=>[...x,{user:q}]);setQuestion('');setBusy(true);
    try {
      const r=await fetch('/api/assistant-preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:q,language,previous:history.current||undefined})});
      const a:Answer=await r.json();
      if(typeof a.text!=='string') throw Error();
      if(a.followup)history.current=a.followup;
      setLines(x=>[...x,{bot:a}]);
    } catch {setLines(x=>[...x,{bot:{text:t('Не удалось получить ответ. Попробуй ещё раз.','Keine Antwort. Bitte erneut versuchen.'),support:true}}]);}
    finally {pending.current=false;setBusy(false);}
  }
  const stages:Record<string,string>={TOP:t('Верхние','Kopf'),HEART:t('Сердце','Herz'),BASE:t('База','Basis')};
  const concentrations:Record<string,string>={EXTRAIT:'Extrait de Parfum',PERFUME:'Parfum',EAU_DE_PARFUM:'Eau de Parfum',EAU_DE_TOILETTE:'Eau de Toilette',EAU_DE_COLOGNE:'Eau de Cologne',ELIXIR:'Elixir'};
  const price=(cents:number)=>new Intl.NumberFormat(language==='ru'?'ru-RU':'de-DE',{style:'currency',currency:'EUR'}).format(cents/100);
  return <main className="ep-assistant">
    <article className="ep-assistant-shell">
      <header className="ep-assistant-header">
        <div><p>EURO PERFUME</p><h1>{t('Парфюмерный помощник','Duftassistent')}</h1></div>
        <div className="ep-assistant-lang" aria-label="Language"><Link href="/ru/assistant-preview" aria-current={language==='ru'?'page':undefined}>RU</Link><Link href="/de/assistant-preview" aria-current={language==='de'?'page':undefined}>DE</Link></div>
      </header>
      <div className="ep-assistant-meta"><span>{t('Закрытый тест · живой каталог','Private Vorschau · Live-Katalog')}</span><button type="button" disabled={busy} onClick={()=>{setLines([]);setQuestion('');history.current='';setSupport(false);setSupportNote('');setSimulated(false);}}><RotateCcw size={14}/>{t('Новый чат','Neuer Chat')}</button></div>
      <div className="ep-assistant-log" role="log" aria-label={t('Переписка','Unterhaltung')} aria-live="polite">
        <div className="ep-assistant-welcome">
          <Sparkles size={20} aria-hidden="true"/>
          <p>{t('Подберу аромат из доступного ассортимента EURO PERFUME. Назови любимую ноту, бренд или парфюмера, а ещё можешь указать объём и бюджет.','Ich finde Düfte aus dem verfügbaren Sortiment von EURO PERFUME. Nenne eine Note, Marke oder einen Parfümeur und gerne auch Größe und Budget.')}</p>
        </div>
        {!lines.length && <div className="ep-assistant-ideas">{ideas.map(i=><button type="button" key={i} onClick={()=>void ask(i)}>{i}</button>)}</div>}
        {lines.map((l,i)=>'user' in l?<div key={i} className="ep-msg-user">{l.user}</div>:<div key={i} className="ep-msg-bot">
          <p>{l.bot.text}</p>
          {l.bot.cards?.map(c=><article key={c.id} className="ep-duft">
            <small>{c.brand}{c.concentration?` · ${concentrations[c.concentration]??c.concentration}`:''}</small>
            <a href={href('product/'+c.id)} target="_blank" rel="noreferrer">{c.name} <ArrowUpRight size={16}/></a>
            {c.perfumer&&<p>{t('Парфюмер','Parfümeur')}: {c.perfumer}</p>}
            {c.matches.length>0&&<p>{t('Совпало','Passt zu')}: {c.matches.join(', ')}</p>}
            {c.group?.length?<p>{t('Семейство','Duftfamilie')}: {c.group.join(', ')}</p>:null}
            {c.pyramid?.length?<details><summary>{t('Пирамида нот','Duftpyramide')}</summary>{Object.entries(stages).map(([stage,label])=>{
              const names=c.pyramid?.filter(x=>x.stage===stage).map(x=>x.name);
              return names?.length?<p key={stage}>{label}: {names.join(', ')}</p>:null;
            })}</details>:null}
            <ul>{c.formats.map((f,j)=><li key={j}>{f.kind==='decant'?t('Отливант','Abfüllung'):t('Флакон','Flakon')} · {f.ml} {t('мл','ml')} · <strong>{price(f.cents)}</strong>{f.physicalStock===false && <small className="ep-stock-note"> · {t('остаток не подтверждён','Lagerbestand nicht bestätigt')}</small>}</li>)}</ul>
          </article>)}
          {l.bot.link&&<a className="ep-answer-link" href={href(l.bot.link)} target="_blank" rel="noreferrer">{t('Открыть на сайте','Im Shop ansehen')} <ArrowUpRight size={13}/></a>}
          {l.bot.support&&<button className="ep-answer-link" type="button" onClick={()=>{setSupport(!support);setSimulated(false);}}>{t('Открыть форму обращения','Kontaktformular öffnen')} <ArrowUpRight size={13}/></button>}
        </div>)}
        {busy&&<div className="ep-msg-bot" role="status">{t('Проверяю…','Ich prüfe…')}</div>}
        <div ref={bottom}/>
      </div>
      {support&&<section className="ep-assistant-support">
        <strong>{t('Обращение в поддержку · симуляция','Supportanfrage · Simulation')}</strong>
        <p>{t('Не вводи реальные данные. Здесь письма не отправляются.','Bitte keine echten Daten eingeben. Es werden keine E-Mails gesendet.')}</p>
        <textarea aria-label={t('Текст обращения','Deine Nachricht')} placeholder={t('Тестовый текст обращения','Testnachricht')} rows={2} maxLength={400} value={supportNote} onChange={e=>{setSupportNote(e.target.value);setSimulated(false);}} />
        <button type="button" disabled={!supportNote.trim()} onClick={()=>setSimulated(true)}>{t('Проверить отправку','Senden simulieren')}</button>
        {simulated&&<p role="status">{t('Тест пройден. Письмо не отправлено.','Test abgeschlossen. Keine E-Mail gesendet.')}</p>}
      </section>}
      <form className="ep-assistant-input" onSubmit={(e:FormEvent)=>{e.preventDefault();void ask(question);}}>
        <MessageCircle size={19} aria-hidden="true"/>
        <input aria-label={t('Твой вопрос','Deine Frage')} placeholder={t('Напиши свой вопрос…','Stelle deine Frage…')} value={question} onChange={e=>setQuestion(e.target.value)} maxLength={400}/>
        <button aria-label={t('Отправить','Senden')} type="submit" disabled={!question.trim()||busy}><ArrowUp size={19}/></button>
      </form>
      <footer>{t('На витрине не опубликовано. Заказы и почта работают только в тестовом режиме.','Nicht im Shop veröffentlicht. Bestellungen und E-Mails werden nur simuliert.')}</footer>
    </article>
  </main>;
}
