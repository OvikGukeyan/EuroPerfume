import {notFound} from 'next/navigation';
import type {Metadata} from 'next';
import {storeAssistantPreviewAllowed} from '@/src/shared/server-lib/store-assistant-catalog';
import {AssistantPreview} from './preview';
import './style.css';

export const dynamic='force-dynamic';
export const metadata:Metadata={title:'EURO PERFUME · Assistant preview',robots:{index:false,follow:false,nocache:true}};

export default async function Page({params}:{params:Promise<{locale:string}>}) {
  if(!storeAssistantPreviewAllowed())notFound();
  const {locale}=await params;
  return <AssistantPreview language={locale==='de'?'de':'ru'}/>;
}
