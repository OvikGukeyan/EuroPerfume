'use client';

import {useEffect, useId, useMemo, useRef, useState, type ChangeEvent} from 'react';
import {Camera, ImagePlus, LoaderCircle, X} from 'lucide-react';
import type {CatalogName} from '@/src/shared/lib/assistant-name-search';
import type {Language} from '@/src/shared/lib/store-assistant';
import {assistantPhotoAccept, assistantPhotoHeaderBytes, assistantPhotoMaxBytes, findPhotoLabelMatches, inspectPhotoLabel, photoDimensionsAllowed, photoRenderSize, readPhotoDimensions} from './assistant-photo-model';
import styles from './assistant-photo-lookup.module.css';

type PhotoIssue='format'|'size'|'decode'|'unavailable'|'ocr';
type Props={language:Language;names:readonly CatalogName[];onSelect:(item:CatalogName)=>void;onClose:()=>void};
class PhotoError extends Error {
  constructor(public readonly issue:PhotoIssue){super(issue);}
}
const assertActive=(signal:AbortSignal)=>{
  if(signal.aborted)throw new DOMException('Photo recognition cancelled','AbortError');
};
async function prepareLabelPhoto(file:File,signal:AbortSignal):Promise<Blob>{
  if(file.size===0)throw new PhotoError('format');
  if(file.size>assistantPhotoMaxBytes)throw new PhotoError('size');
  const dims=readPhotoDimensions(new Uint8Array(await file.slice(0,assistantPhotoHeaderBytes).arrayBuffer()));
  assertActive(signal);
  if(!dims)throw new PhotoError('format');
  if(!photoDimensionsAllowed(dims.width,dims.height))throw new PhotoError('size');
  const src=URL.createObjectURL(new Blob([file],{type:dims.type}));
  try {
    const img=new Image();
    const loaded=new Promise<void>((resolve,reject)=>{
      img.onload=()=>resolve();
      img.onerror=()=>reject(new PhotoError('decode'));
    });
    img.src=src;
    await loaded;
    assertActive(signal);
    if(!photoDimensionsAllowed(img.naturalWidth,img.naturalHeight))throw new PhotoError('size');
    const size=photoRenderSize(img.naturalWidth,img.naturalHeight);
    const canvas=document.createElement('canvas');
    canvas.width=size.width;
    canvas.height=size.height;
    const context=canvas.getContext('2d',{alpha:false});
    if(!context)throw new PhotoError('decode');
    context.fillStyle='#fff';
    context.fillRect(0,0,size.width,size.height);
    context.drawImage(img,0,0,size.width,size.height);
    try {
      return await new Promise<Blob>((resolve,reject)=>{
        canvas.toBlob(blob=>blob?resolve(blob):reject(new PhotoError('decode')),'image/png');
      });
    }finally{
      canvas.width=0;
      canvas.height=0;
    }
  }finally{URL.revokeObjectURL(src);}
}

const concentrationLabels:Record<string,string>={
  EXTRAIT:'Extrait de Parfum',
  PERFUME:'Parfum',
  EAU_DE_PARFUM:'Eau de Parfum',
  EAU_DE_TOILETTE:'Eau de Toilette',
  EAU_DE_COLOGNE:'Eau de Cologne',
  ELIXIR:'Elixir',
};

export function AssistantPhotoLookup({language,names,onSelect,onClose}:Props){
  const ru=language==='ru';
  const t=(r:string,d:string)=>ru?r:d;
  const title=useId();
  const recognizedTitle=useId();
  const camera=useRef<HTMLInputElement>(null);
  const gallery=useRef<HTMLInputElement>(null);
  const task=useRef<AbortController|null>(null);
  const previewRef=useRef<string|null>(null);
  const [preview,setPreview]=useState<string|null>(null);
  const [reading,setReading]=useState(false);
  const [attempted,setAttempted]=useState(false);
  const [progress,setProgress]=useState(0);
  const [issue,setIssue]=useState<PhotoIssue|null>(null);
  const [label,setLabel]=useState('');
  const {matches,editionHint}=useMemo(()=>inspectPhotoLabel(label,names),[label,names]);
  useEffect(()=>()=>{task.current?.abort();if(previewRef.current)URL.revokeObjectURL(previewRef.current);},[]);

  const reset=()=>{
    task.current?.abort();
    task.current=null;
    if(previewRef.current)URL.revokeObjectURL(previewRef.current);
    previewRef.current=null;
    setPreview(null);setReading(false);setAttempted(false);setProgress(0);setIssue(null);setLabel('');
  };
  const submit=async(file:File)=>{
    reset();
    const controller=new AbortController();
    task.current=controller;
    setReading(true);setAttempted(true);
    try{
      const normalized=await prepareLabelPhoto(file,controller.signal);
      assertActive(controller.signal);
      const url=URL.createObjectURL(normalized);
      previewRef.current=url;
      setPreview(url);
      const {canReadPhotoLabel,recognizePhotoLabel}=await import('./assistant-photo-ocr');
      assertActive(controller.signal);
      if(!canReadPhotoLabel())throw new PhotoError('unavailable');
      const text=await recognizePhotoLabel(normalized,controller.signal,value=>{
        if(!controller.signal.aborted)setProgress(previous=>Math.max(previous,value));
      },text=>findPhotoLabelMatches(text,names).length>0);
      if(!controller.signal.aborted)setLabel(text);
    }catch(error){
      if(!controller.signal.aborted)setIssue(error instanceof PhotoError?error.issue:'ocr');
    }finally{
      if(task.current===controller){
        task.current=null;
        if(!controller.signal.aborted)setReading(false);
      }
    }
  };
  const onFile=(event:ChangeEvent<HTMLInputElement>)=>{
    const file=event.target.files?.[0];
    event.target.value='';
    if(file)void submit(file);
  };
  const issueText=issue===null?null:({
    format:t('Нужен снимок в JPG, PNG или WebP. Для HEIC подойдёт скриншот фото.','Bitte verwende JPG, PNG oder WebP. Bei HEIC hilft ein Screenshot des Fotos.'),
    size:t('Фото слишком большое. Попробуй обрезать его до этикетки или выбрать файл до 12 МБ.','Das Foto ist zu groß. Schneide es auf das Etikett zu oder wähle eine Datei bis 12 MB.'),
    decode:t('Не удалось открыть фото. Попробуй сделать новый снимок этикетки.','Das Foto ließ sich nicht öffnen. Fotografiere das Etikett erneut.'),
    unavailable:t('В этом браузере распознавание фото недоступно. Название можно ввести вручную.','Dieser Browser unterstützt keine Fotoerkennung. Du kannst den Namen eingeben.'),
    ocr:t('Распознавание не удалось. Попробуй ещё раз или введи название вручную.','Die Erkennung war nicht möglich. Versuche es erneut oder gib den Namen ein.'),
  } as const)[issue];
  return <section className={styles.panel} aria-labelledby={title} aria-busy={reading}>
    <div className={styles.heading}>
      <strong id={title}>{t('Найти аромат по фото','Duft per Foto finden')}</strong>
      <button type="button" className={styles.icon} onClick={()=>{reset();onClose();}} aria-label={t('Закрыть поиск по фото','Fotosuche schließen')}><X size={16}/></button>
    </div>
    <p>{t('Сфотографируй название на флаконе или коробке. Фото останется на устройстве.','Fotografiere den Namen auf dem Flakon oder der Verpackung. Das Foto bleibt auf deinem Gerät.')}</p>
    <input ref={camera} type="file" accept={assistantPhotoAccept} capture="environment" onChange={onFile} hidden/>
    <input ref={gallery} type="file" accept={assistantPhotoAccept} onChange={onFile} hidden/>
    <div className={styles.actions}>
      <button type="button" onClick={()=>camera.current?.click()}><Camera size={15}/>{t('Сделать фото','Foto aufnehmen')}</button>
      <button type="button" onClick={()=>gallery.current?.click()}><ImagePlus size={15}/>{t('Выбрать фото','Foto auswählen')}</button>
      {attempted&&<button type="button" className={styles.clear} onClick={reset}>{t('Убрать фото','Foto entfernen')}</button>}
    </div>
    {preview&&<div className={styles.preview}>
      {/* The blob URL is local to this tab, never sent through Next image optimization. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={preview} alt={t('Выбранное фото этикетки','Ausgewähltes Foto des Etiketts')}/>
    </div>}
    {reading&&<div className={styles.progress} role="status"><LoaderCircle size={15}/><span>{t('Читаю надпись…','Lese das Etikett…')}{progress>0?` ${Math.round(progress*100)} %`:''}</span></div>}
    {issueText&&<p className={styles.issue} role="status">{issueText}</p>}
    {attempted&&!reading&&(preview||issue==='ocr'||issue==='unavailable')&&<div className={styles.result}>
      <label id={recognizedTitle} htmlFor={`${recognizedTitle}-input`}>{t('Текст с этикетки','Text auf dem Etikett')}</label>
      <textarea id={`${recognizedTitle}-input`} rows={2} maxLength={400} value={label}
        onChange={event=>setLabel(event.target.value)} onKeyDown={event=>{if(event.key==='Enter')event.preventDefault();}}
        placeholder={t('Введи или поправь название','Namen eingeben oder korrigieren')}/>
      {editionHint&&<p role="status">{editionHint==='unavailable'
        ?t('На фото указана концентрация, которой нет среди совпадений в каталоге. Ниже другие версии.','Die erkannte Konzentration ist unter den Katalogtreffern nicht vorhanden. Unten stehen andere Varianten.')
        :editionHint==='conflicting'
          ?t('На фото распознаны разные обозначения концентрации. Сверь версию с флаконом.','Auf dem Foto wurden unterschiedliche Konzentrationen erkannt. Vergleiche die Variante mit dem Flakon.')
          :t('В каталоге есть разные концентрации этого аромата. Выбери ту, что указана на флаконе.','Diesen Duft gibt es in mehreren Konzentrationen. Wähle die Angabe auf dem Flakon.')}</p>}
      {matches.length>0?<ul className={styles.matches} aria-label={t('Варианты из каталога','Treffer im Katalog')}>
        {matches.map(item=><li key={item.id}><button type="button" onClick={()=>onSelect(item)}>
          <strong>{item.name}</strong>
          <small>{[item.brand,item.concentration?concentrationLabels[item.concentration]??item.concentration:null].filter(Boolean).join(' · ')}</small>
        </button></li>)}
      </ul>:!issue&&<p role="status">{label.trim()
        ?t('Не нашёл совпадение в каталоге. Уточни название или попробуй более чёткое фото.','Kein Treffer im Katalog. Korrigiere den Namen oder versuche ein schärferes Foto.')
        :t('Надпись не читается. Попробуй снять этикетку ближе, прямо и без бликов.','Die Aufschrift ist nicht lesbar. Fotografiere das Etikett näher, gerade und ohne Spiegelungen.')}</p>}
    </div>}
  </section>;
}
