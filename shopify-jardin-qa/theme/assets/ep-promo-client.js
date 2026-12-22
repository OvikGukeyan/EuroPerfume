/* Shared interaction adapter; no pricing, email, or customer data in the creative. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else if (root.document) { root.EPPromo = api; api.mountAll(root.document); root.document.addEventListener('shopify:section:load',()=>api.mountAll(root.document)); }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const PATH = '/apps/ep-jardin';
  const SHOP = 'euro-perfume-jardin-qa.myshopify.com';
  const KEY = 'ep-promo:jardin:qa:v1';
  const uuid = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
  const tier = value => [5, 10, 15].includes(value);
  const now = () => Date.now();
  function storeFor(storage) {
    return {
      get() {
        try {
          const value = JSON.parse(storage.getItem(KEY) || '{}');
          if (!uuid(value.clientId)) return {};
          return {clientId:value.clientId, ...(uuid(value.token) && Number.isFinite(value.expiresAt) ? {token:value.token, expiresAt:value.expiresAt, pendingLogin:value.pendingLogin===true} : {})};
        } catch { return {}; }
      },
      set(value) { try { storage.setItem(KEY, JSON.stringify(value)); return true; } catch { return false; } },
    };
  }
  function controller({host, locale, request, storage, randomId, clock=now}) {
    const cache = storeFor(storage);
    if (!['de','en','ru'].includes(locale)) locale='de';
    let ready=false, busy=false, checkRun=0;
    const validHost=host===SHOP;
    const safeRequest=async (body) => {
      try {
        const response = await request(PATH, {method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',redirect:'error',headers:body?{'content-type':'application/json'}:{},...(body?{body:JSON.stringify(body)}:{})});
        if (!response.ok || !/^application\/json(?:;|$)/i.test(response.headers.get('content-type')||'')) return {state:'inactive'};
        const data = await response.json();
        if (!data || typeof data!=='object' || typeof data.state!=='string') return {state:'inactive'};
        return data;
      } catch { return {state:'inactive'}; }
    };
    async function check() { const run=++checkRun; ready=false; const good=validHost && (await safeRequest()).state==='ready'; if(run===checkRun)ready=good; return run===checkRun&&ready; }
    async function operate(action, {resumeOnly=false}={}) {
      if (!ready || busy) return {state:'inactive'};
      busy=true;
      try {
        const old=cache.get();
        const clientId=old.clientId || randomId();
        if (!uuid(clientId)) return {state:'inactive'};
        if (resumeOnly && (!old.token || !old.pendingLogin)) return {state:'expired'};
        if (resumeOnly && old.expiresAt<=clock()) { cache.set({clientId}); return {state:'expired'}; }
        if (!cache.set({clientId,...(old.token&&old.expiresAt>clock()?{token:old.token,expiresAt:old.expiresAt,pendingLogin:old.pendingLogin===true}:{})})) return {state:'inactive'};
        const token=old.token&&old.expiresAt>clock()?old.token:undefined;
        if (action==='claim' && !token) return {state:'expired'};
        const result=await safeRequest({action,locale,clientId,...(token?{token}:{})});
        if (['held','needs_account'].includes(result.state)) {
          const expiresAt=Date.parse(result.expiresAt);
          if (!tier(result.percentage)||!uuid(result.token)||!Number.isFinite(expiresAt)||expiresAt<=clock()) return {state:'inactive'};
          if (resumeOnly && result.token!==token) return {state:'expired'};
          if (!cache.set({clientId,token:result.token,expiresAt})) return {state:'inactive'};
          return {state:result.state,percentage:result.percentage,expiresAt};
        }
        if (['awarded','already'].includes(result.state) && tier(result.percentage)) {
          cache.set({clientId});
          return {state:result.state,percentage:result.percentage,delivery:result.delivery==='not_sent'?'not_sent':'pending'};
        }
        if (['expired','sold_out'].includes(result.state)) { cache.set({clientId}); return {state:result.state}; }
        return {state:'inactive'};
      } finally { busy=false; }
    }
    return Object.freeze({check,catch:()=>operate('catch'),claim:()=>operate('claim'),resume:()=>operate('claim',{resumeOnly:true}),markLogin:()=>{const old=cache.get();return !!old.token&&cache.set({...old,pendingLogin:true});},stored:()=>cache.get()});
  }
  function mountAll(document) {
    const copy={
      de:{catch:'Schmetterling fangen · bis zu 15 %',held:p=>p+' % Rabatt',confirm:'Gutschein anfordern',login:'Anmelden und Gutschein anfordern',pending:'Gutschein erstellt. Der E-Mail-Versand wird geprüft.',noMail:'Testgutschein erstellt. Es wurde keine E-Mail versendet.',expired:'Die Reservierung ist abgelaufen. Bitte erneut versuchen.',sold:'Derzeit sind keine Gutscheine verfügbar.',inactive:'Momentan nicht verfügbar.'},
      en:{catch:'Catch a butterfly · up to 15%',held:p=>p+'% discount',confirm:'Request voucher',login:'Sign in to request voucher',pending:'Voucher created. Email delivery is pending.',noMail:'Test voucher created. No email was sent.',expired:'Your reservation expired. Please try again.',sold:'No vouchers available right now.',inactive:'Currently unavailable.'},
      ru:{catch:'Поймать бабочку · до 15%',held:p=>'Скидка '+p+'%',confirm:'Получить промокод',login:'Войти и получить промокод',pending:'Промокод создан. Отправка письма ещё не подтверждена.',noMail:'Тестовый промокод создан. Письмо не отправлялось.',expired:'Резерв истёк. Попробуйте снова.',sold:'Сейчас промокодов нет.',inactive:'Сейчас недоступно.'}
    };
    for (const element of document.querySelectorAll('[data-ep-promo]:not([data-ep-promo-mounted])')) {
      element.dataset.epPromoMounted='true';
      const language=element.dataset.locale, t=copy[language]||copy.de;
      const triggers=[...element.querySelectorAll('[data-promo-trigger]')], field=element.querySelector('.ep-jardin__field');
      const button=element.querySelector('[data-promo-catch]'), dialog=element.querySelector('[data-promo-dialog]'), message=element.querySelector('[data-promo-message]'), confirm=element.querySelector('[data-promo-confirm]'), login=element.querySelector('[data-promo-login]');
      if (!button||!dialog||!message||!confirm||!login||typeof dialog.showModal!=='function') continue;
      let storage;try{storage=window.sessionStorage;}catch{continue;}
      const ctrl=controller({host:location.hostname,locale:language,request:fetch.bind(window),storage,randomId:()=>crypto.randomUUID()});
      button.textContent=t.catch; confirm.textContent=t.confirm; login.textContent=t.login;
      const show=(r)=>{
        confirm.hidden=true;login.hidden=true;
        if(['held','needs_account'].includes(r.state)){
          message.textContent=t.held(r.percentage);
          if (r.state==='needs_account'||element.dataset.signedIn!=='true') login.hidden=false; else confirm.hidden=false;
        }else if(['awarded','already'].includes(r.state)) message.textContent=r.delivery==='not_sent'?t.noMail:t.pending;
        else message.textContent=r.state==='expired'?t.expired:r.state==='sold_out'?t.sold:t.inactive;
        if(!dialog.open)dialog.showModal();
      };
      async function recheck() { button.hidden=true; for(const trigger of triggers){trigger.disabled=true;trigger.tabIndex=-1;} element.dataset.promoReady='false'; if(field)field.setAttribute('aria-hidden','true'); if(await ctrl.check()){button.hidden=false;for(const trigger of triggers){trigger.disabled=false;trigger.tabIndex=0;} element.dataset.promoReady='true';if(field)field.removeAttribute('aria-hidden');} }
      let working=false;
      async function clicked(e){if(!e.target.closest('[data-promo-catch],[data-promo-trigger]')||button.hidden||working)return;working=true;try{button.disabled=true;show(await ctrl.catch());}finally{button.disabled=false;working=false;}}
      element.addEventListener('click',clicked);
      confirm.addEventListener('click',async()=>{if(working)return;working=true;try{show(await ctrl.claim());}finally{working=false;}});
      login.addEventListener('click',e=>{if(!ctrl.markLogin()){e.preventDefault();show({state:'inactive'});}});
      window.addEventListener('pageshow',recheck);
      const dispose=event=>{if(!event.target.contains(element))return;window.removeEventListener('pageshow',recheck);document.removeEventListener('shopify:section:unload',dispose);};
      document.addEventListener('shopify:section:unload',dispose);
      recheck().then(async()=>{if(!button.hidden&&element.dataset.signedIn==='true'&&ctrl.stored().pendingLogin)show(await ctrl.resume());});
    }
  }
  return {controller,mountAll};
});
