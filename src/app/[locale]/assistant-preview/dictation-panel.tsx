'use client';

import {Pause,Play,SendHorizontal,Trash2} from 'lucide-react';
import {assistantMessageLimit,dictationDraftLimit} from '@/src/shared/lib/assistant-input-limits';
import styles from './dictation-panel.module.css';

type Status='starting'|'listening'|'finishing'|'paused';

type Props={
  language:'ru'|'de';
  status:Status;
  elapsed:number;
  transcript:string;
  canSend:boolean;
  tooLong:boolean;
  interrupted?:boolean;
  onPause:()=>void;
  onResume:()=>void;
  onDelete:()=>void;
  onSend:()=>void;
  onEdit:(value:string)=>void;
};

const statusLabel={
  starting:{ru:'Включаю микрофон…',de:'Mikrofon wird aktiviert …'},
  listening:{ru:'Слушаю…',de:'Ich höre zu …'},
  finishing:{ru:'Обрабатываю речь…',de:'Sprache wird verarbeitet …'},
  paused:{ru:'Пауза. Текст можно исправить.',de:'Pausiert. Du kannst den Text bearbeiten.'},
};

const wave=[2,2,4,9,5,12,16,6,9,4,2,5,12,17,8,13,16,8,5,2,5,7,13,6,11,15,7,9,5,3,7,11,5,8,4,2];

export function DictationPanel({language,status,elapsed,transcript,canSend,tooLong,interrupted,onPause,onResume,onDelete,onSend,onEdit}:Props){
  const t=(ru:string,de:string)=>language==='ru'?ru:de;
  const seconds=Number.isFinite(elapsed)?Math.max(0,Math.floor(elapsed)):0;
  const time=`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
  const paused=status==='paused';
  const canToggle=(paused||status==='listening')&&!tooLong;
  const toggleLabel=paused?t('Продолжить диктовку','Diktat fortsetzen'):t('Пауза диктовки','Diktat pausieren');
  const deleteLabel=t('Удалить диктовку','Diktat löschen');
  const sendLabel=t('Отправить текст','Text senden');

  return <section className={styles.panel} data-status={status} aria-label={t('Голосовой ввод','Spracheingabe')}>
    <div className={styles.capsule}>
      <span className={styles.timer} role="timer" aria-label={t('Время диктовки','Dauer des Diktats')}>{time}</span>
      <svg className={styles.wave} viewBox="0 0 180 22" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        {wave.map((height,i)=><rect key={i} x={i*5+1} y={(22-height)/2} width="2.5" height={height} rx="1.25" fill="currentColor"/>)}
      </svg>
    </div>
    <p className={styles.status} role="status">{tooLong?t(`Сократите текст до ${assistantMessageLimit} символов. Черновик сохранён.`,`Bitte auf ${assistantMessageLimit} Zeichen kürzen. Der Entwurf bleibt erhalten.`):paused&&interrupted?t('Микрофон остановился. Текст сохранён. Нажмите ▶ для продолжения или отправьте текст.','Das Mikrofon hat aufgehört. Der Text bleibt erhalten. Tippe auf ▶ oder sende den Text.'):statusLabel[status][language]}</p>
    {(paused||transcript.length>0)&&<textarea className={styles.transcript} aria-label={t('Распознанный текст','Erkannter Text')}
      placeholder={t('Текст диктовки…','Diktierter Text …')} value={transcript} rows={2} maxLength={dictationDraftLimit}
      readOnly={!paused} onChange={event=>onEdit(event.target.value)}/>}
    <div className={styles.controls}>
      <button type="button" className={styles.delete} aria-label={deleteLabel} title={deleteLabel} onClick={onDelete}>
        <Trash2 size={19} aria-hidden="true"/>
      </button>
      <button type="button" className={styles.toggle} aria-label={toggleLabel} title={toggleLabel} disabled={!canToggle}
        onClick={paused?onResume:onPause}>
        {paused?<Play size={19} aria-hidden="true"/>:<Pause size={19} aria-hidden="true"/>}
      </button>
      <button type="button" className={styles.send} aria-label={sendLabel} title={sendLabel} disabled={!canSend} onClick={onSend}>
        <SendHorizontal size={21} aria-hidden="true"/>
      </button>
    </div>
  </section>;
}
