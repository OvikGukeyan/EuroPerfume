import 'server-only';

import {createHmac, randomUUID, timingSafeEqual} from 'node:crypto';
import type {Prisma} from '@prisma/client';
import prisma from '@/prisma/prisma-client';
import {assistantHistoryDays, assistantHistoryLimit, mergeHistorySnapshot} from '@/src/shared/lib/assistant-private-history';
import type {Conversation} from '@/src/shared/lib/assistant-conversation';

const initialGeneration='00000000-0000-0000-0000-000000000000';
const ownerToken=(ownerId:number,generation:string)=>{
  const secret=process.env.NEXTAUTH_SECRET;
  if(!secret)throw new Error('Assistant history is unavailable');
  return createHmac('sha256',secret).update(`europ-assistant-history:v1:${ownerId}:${generation}`).digest('base64url');
};
const matches=(token:string,expected:string)=>/^[a-zA-Z0-9_-]{43}$/u.test(token)
  &&timingSafeEqual(Buffer.from(token),Buffer.from(expected));

function parseConversation(value:Prisma.JsonValue):Conversation {
  // Snapshots only enter from the bounded, normalized server write below.
  return value as unknown as Conversation;
}

export async function readAssistantHistory(owner:number) {
  const [scope]=await prisma.$queryRaw<{generation:string; history:Prisma.JsonArray}[]>`
    SELECT s.generation, coalesce(
      (SELECT jsonb_agg(recent.snapshot ORDER BY recent.updated_at DESC, recent.conversation_id)
       FROM (
         SELECT c.snapshot, c.updated_at, c.conversation_id
         FROM europerfume_internal.assistant_history_conversation c
         WHERE c.owner_id=s.owner_id
           AND c.updated_at > statement_timestamp() - (${assistantHistoryDays} * interval '1 day')
         ORDER BY c.updated_at DESC, c.conversation_id LIMIT ${assistantHistoryLimit}
       ) recent),
      '[]'::jsonb) AS history
    FROM europerfume_internal.assistant_history_scope s WHERE s.owner_id=${owner}
  `;
  return {history:scope?.history.map(parseConversation)??[],account:ownerToken(owner,scope?.generation??initialGeneration)};
}

async function authorizedScope<T>(
  owner:number, token:string, operation:(tx:Prisma.TransactionClient,generation:string)=>Promise<T>
):Promise<T|null> {
  if(!/^[a-zA-Z0-9_-]{43}$/u.test(token))return null;
  return prisma.$transaction(async tx=>{
    // Own-account row lock serializes clear/prune/upserts even across instances.
    // Avoid creating a row for a client with a stale token on a new account.
    await tx.$executeRaw`
      INSERT INTO europerfume_internal.assistant_history_scope (owner_id)
      SELECT ${owner}::integer WHERE ${matches(token,ownerToken(owner,initialGeneration))}
      ON CONFLICT (owner_id) DO NOTHING
    `;
    const [scope]=await tx.$queryRaw<{generation:string}[]>`
      SELECT generation FROM europerfume_internal.assistant_history_scope
      WHERE owner_id=${owner} FOR UPDATE
    `;
    if(!scope||!matches(token,ownerToken(owner,scope.generation)))return null;
    return operation(tx,scope.generation);
  });
}

export function putAssistantConversation(owner:number, token:string, incoming:Conversation) {
  return authorizedScope(owner,token,async(tx,generation)=>{
    const [previous]=await tx.$queryRaw<{snapshot:Prisma.JsonValue}[]>`
      SELECT snapshot FROM europerfume_internal.assistant_history_conversation
      WHERE owner_id=${owner} AND conversation_id=${incoming.id}::uuid
        AND updated_at > statement_timestamp() - (${assistantHistoryDays} * interval '1 day')
    `;
    const stored=previous?parseConversation(previous.snapshot):undefined;
    const conversation=mergeHistorySnapshot(stored,incoming,Date.now());
    if(conversation!==stored){
      await tx.$executeRaw`
        INSERT INTO europerfume_internal.assistant_history_conversation
          (owner_id, conversation_id, updated_at, snapshot)
        VALUES (${owner}, ${incoming.id}::uuid, statement_timestamp(), ${JSON.stringify(conversation)}::jsonb)
        ON CONFLICT (owner_id, conversation_id) DO UPDATE
        SET updated_at=excluded.updated_at, snapshot=excluded.snapshot
      `;
    }
    await tx.$executeRaw`
      DELETE FROM europerfume_internal.assistant_history_conversation c
      WHERE c.owner_id=${owner} AND (
        c.updated_at <= statement_timestamp() - (${assistantHistoryDays} * interval '1 day')
        OR c.conversation_id IN (
          SELECT old.conversation_id FROM europerfume_internal.assistant_history_conversation old
          WHERE old.owner_id=${owner}
          ORDER BY old.updated_at DESC, old.conversation_id OFFSET ${assistantHistoryLimit}
        )
      )
    `;
    return {conversation,account:ownerToken(owner,generation)};
  });
}

export function clearAssistantHistory(owner:number, token:string) {
  return authorizedScope(owner,token,async tx=>{
    const next=randomUUID();
    await tx.$executeRaw`
      DELETE FROM europerfume_internal.assistant_history_conversation WHERE owner_id=${owner}
    `;
    await tx.$executeRaw`
      UPDATE europerfume_internal.assistant_history_scope SET generation=${next}::uuid WHERE owner_id=${owner}
    `;
    return ownerToken(owner,next);
  });
}
