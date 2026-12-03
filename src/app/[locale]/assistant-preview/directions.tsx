'use client';
import {Check,ChevronDown} from 'lucide-react';
import {useState,useId} from 'react';
import {directionMarker,type DirectionPicker} from '@/src/shared/lib/assistant-directions';
import type {Language} from '@/src/shared/lib/store-assistant';

export function AssistantDirections({picker,language,disabled,unknown,onChoose,onUnknown}:{
  picker:DirectionPicker; language:Language; disabled:boolean; unknown?:string;
  onChoose:(label:string,wire:string)=>void; onUnknown:(label:string)=>void;
}){
  const [expanded,setExpanded]=useState(false);
  const [selected,setSelected]=useState<string[]>([]);
  const listId=useId();
  const t=(ru:string,de:string)=>language==='ru'?ru:de;
  // Keep selected options visible even after collapsing the full list.
  const visible=expanded?picker.all:picker.all.filter(d=>picker.quick.some(q=>q.id===d.id)||selected.includes(d.id));
  const options=picker.all.length>picker.quick.length;
  return <section className="ep-direction-picker" aria-label={t('Направления ароматов','Duftrichtungen')}>
    <div id={listId} className="ep-help-next">
      {visible.map(({id,label})=><button type="button" className="ep-direction-chip" key={id}
        disabled={disabled} aria-pressed={selected.includes(id)}
        onClick={()=>setSelected(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id])}>
        {selected.includes(id)&&<Check size={12} aria-hidden="true"/>}{label}
      </button>)}
    </div>
    <div className="ep-direction-actions">
      {options&&<button type="button" className="ep-text-button" aria-expanded={expanded} aria-controls={listId}
        onClick={()=>setExpanded(old=>!old)} disabled={disabled}>
        {expanded?t('Свернуть список','Liste einklappen'):t('Все направления','Alle Duftrichtungen')} <ChevronDown size={13} aria-hidden="true"/>
      </button>}
      {unknown&&<button type="button" className="ep-text-button" onClick={()=>onUnknown(unknown)} disabled={disabled}>{unknown}</button>}
      <button type="button" className="ep-primary" disabled={disabled||!selected.length}
        onClick={()=>onChoose(picker.all.filter(d=>selected.includes(d.id)).map(d=>d.label).join(', '),directionMarker+selected.join(','))}>
        {t('Продолжить','Weiter')}{selected.length>0&&' · '+selected.length}
      </button>
    </div>
  </section>;
}
