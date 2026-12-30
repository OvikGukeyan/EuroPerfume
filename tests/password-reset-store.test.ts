import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { consumePasswordReset, issuePasswordReset, isUsablePasswordReset, newResetToken, validResetPassword } from '../src/shared/server-lib/password-reset-store';

test('isolated PostgreSQL reset lifecycle preserves signup and consent; no mail', async () => {
  const pg = new PGlite();
  try {
    await pg.exec(`CREATE SCHEMA europerfume_internal; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE TABLE public."User"(id integer PRIMARY KEY,email text UNIQUE,password text,"updatedAt" timestamp,verified timestamp);
      CREATE TABLE public."VerificationCode"("userId" integer PRIMARY KEY,code text);
      CREATE TABLE public."AccountConsent"("userId" integer PRIMARY KEY, confirmed boolean);
      INSERT INTO public."User" VALUES (1,'one@example.test','oldhash',now(),now()),(2,'two@example.test','pendinghash',now(),null);
      INSERT INTO public."VerificationCode" VALUES (1,'v2_legacy'),(2,'v2_pending');
      INSERT INTO public."AccountConsent" VALUES(1,true),(2,false);`);
    await pg.exec(readFileSync('supabase/migrations/20261230213000_private_password_reset.sql','utf8'));
    const db = { async $queryRaw<T>(strings:TemplateStringsArray,...values:unknown[]):Promise<T>{
      const sql=strings.map((s,i)=>i===0?s:`$${i}${s}`).join('');
      return (await pg.query(sql,values as any[])).rows as T;
    }};
    const a=newResetToken(), b=newResetToken(), c=newResetToken();
    assert.notEqual(a,b); assert.equal(await issuePasswordReset(db,'unknown@example.test',a),null);
    assert.equal(await issuePasswordReset(db,'two@example.test',a),null);
    assert.equal(await issuePasswordReset(db,'one@example.test',a),'one@example.test');
    assert.equal(await issuePasswordReset(db,'one@example.test',b),null);
    assert.equal(await isUsablePasswordReset(db,a),true); assert.equal(await isUsablePasswordReset(db,'v2_legacy'),false);
    assert.equal(await consumePasswordReset(db,'v2_legacy','bad'),false);
    const raw=await pg.query('SELECT token_hash FROM europerfume_internal.password_reset');assert.notEqual((raw.rows[0] as any).token_hash,a);
    await pg.exec("UPDATE europerfume_internal.password_reset SET created_at=now()-interval '3 minutes'");
    const issued=await Promise.all([issuePasswordReset(db,'one@example.test',b),issuePasswordReset(db,'one@example.test',c)]);
    assert.equal(issued.filter(Boolean).length,1);const active=issued[0]?b:c;
    assert.equal(await isUsablePasswordReset(db,a),false); assert.equal(await isUsablePasswordReset(db,active),true);
    const consumed=await Promise.all([consumePasswordReset(db,active,'freshhash'),consumePasswordReset(db,active,'otherhash')]);
    assert.equal(consumed.filter(Boolean).length,1); assert.equal(await isUsablePasswordReset(db,active),false);
    assert.equal(await consumePasswordReset(db,active,'bad'),false);
    const user = await pg.query('SELECT password,verified FROM public."User" WHERE id=1');
    assert.equal((user.rows[0] as any).password,consumed[0]?'freshhash':'otherhash');assert.ok((user.rows[0] as any).verified);
    const v=await pg.query('SELECT code FROM public."VerificationCode" ORDER BY "userId"');assert.deepEqual(v.rows,[{code:'v2_legacy'},{code:'v2_pending'}]);
    const consent = await pg.query('SELECT confirmed FROM public."AccountConsent" ORDER BY "userId"'); assert.deepEqual(consent.rows,[{confirmed:true},{confirmed:false}]);
    const d=newResetToken();assert.equal(await issuePasswordReset(db,'one@example.test',d),'one@example.test');
    await pg.exec("UPDATE public.\"User\" SET password='externally-changed' WHERE id=1");
    assert.equal(await isUsablePasswordReset(db,d),false);assert.equal(await consumePasswordReset(db,d,'bad'),false);
    const e=newResetToken();assert.equal(await issuePasswordReset(db,'one@example.test',e),'one@example.test');
    await pg.exec("UPDATE europerfume_internal.password_reset SET created_at=now()-interval '2 hours', expires_at=now()-interval '1 hour'");
    assert.equal(await isUsablePasswordReset(db,e),false);assert.equal(await consumePasswordReset(db,e,'bad'),false);
    const priv=await pg.query("SELECT has_table_privilege('anon','europerfume_internal.password_reset','SELECT') AS permitted");assert.equal((priv.rows[0] as any).permitted,false);
    assert.equal(validResetPassword('12345678'),true);assert.equal(validResetPassword('short'),false);assert.equal(validResetPassword('ü'.repeat(37)),false);
  } finally { await pg.close(); }
});

test('closed recovery workflow creates actual branded email link and changes only the synthetic password', async () => {
  const {requestPasswordReset,completePasswordReset}=await import('../src/shared/server-lib/password-reset-service');
  const {PasswordResetTemplate}=await import('../src/shared/components/shared/email-templates/password-reset');
  const {createElement}=await import('react');
  const {renderToStaticMarkup}=await import('react-dom/server');
  const {hashSync,compareSync}=await import('bcrypt');
  const pg = new PGlite();
  try {
    await pg.exec(`CREATE SCHEMA europerfume_internal; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE TABLE public."User"(id integer PRIMARY KEY,email text UNIQUE,password text,"updatedAt" timestamp,verified timestamp);
      CREATE TABLE public."VerificationCode"("userId" integer PRIMARY KEY,code text);
      CREATE TABLE public."AccountConsent"("userId" integer PRIMARY KEY,confirmed boolean);
      INSERT INTO public."VerificationCode" VALUES(1,'v2_retained'); INSERT INTO public."AccountConsent" VALUES(1,true);`);
    await pg.query('INSERT INTO public."User" VALUES(1,$1,$2,now(),now()),(2,$3,$4,now(),null)', ['buyer@example.test',hashSync('old-passphrase',4),'unverified@example.test',hashSync('other-passphrase',4)]);
    await pg.exec(readFileSync('supabase/migrations/20261230213000_private_password_reset.sql','utf8'));
    const db = { async $queryRaw<T>(strings:TemplateStringsArray,...values:unknown[]):Promise<T>{
      const sql=strings.map((s,i)=>i===0?s:`$${i}${s}`).join('');return (await pg.query(sql,values as any[])).rows as T;
    }};
    const sent:{recipient:string,html:string}[]=[];
    const fakeMail=async(recipient:string,code:string)=>{ sent.push({recipient,html:renderToStaticMarkup(createElement(PasswordResetTemplate,{code}))}); };
    await requestPasswordReset(db,'unknown@example.test',fakeMail);await requestPasswordReset(db,'unverified@example.test',fakeMail);assert.equal(sent.length,0);
    await requestPasswordReset(db,'buyer@example.test',fakeMail);await requestPasswordReset(db,'buyer@example.test',fakeMail);assert.equal(sent.length,1);
    assert.equal(sent[0].recipient,'buyer@example.test');const match=sent[0].html.match(/https:\/\/euro-perfume-inky\.vercel\.app\/de\/reset\/(reset_[a-f0-9]{64})/);assert.ok(match);
    const token=match[1];assert.equal(await isUsablePasswordReset(db,token),true);
    assert.equal(await completePasswordReset(db,token,'short'),false);
    assert.equal(await completePasswordReset(db,'v2_retained','new-passphrase'),false);
    assert.equal(await completePasswordReset(db,token,'new-passphrase'),true);
    assert.equal(await completePasswordReset(db,token,'changed-again'),false);
    const user = await pg.query<{password:string,verified:Date}>('SELECT password,verified FROM public."User" WHERE id=1');
    assert.equal(compareSync('new-passphrase',user.rows[0].password),true);assert.equal(compareSync('old-passphrase',user.rows[0].password),false);
    assert.ok(user.rows[0].verified);
    assert.deepEqual((await pg.query('SELECT code FROM public."VerificationCode"')).rows,[{code:'v2_retained'}]);
    assert.deepEqual((await pg.query('SELECT confirmed FROM public."AccountConsent"')).rows,[{confirmed:true}]);
    assert.equal(sent.length,1);
  } finally { await pg.close(); }
});
