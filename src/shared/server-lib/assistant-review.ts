import 'server-only';

import prisma from '@/prisma/prisma-client';
import {assistantReviewQuestionKey, type AssistantReviewLanguage, type AssistantReviewReason} from '@/src/shared/lib/assistant-review-privacy';
import {isAssistantReviewTopic,type AssistantReviewTopic} from '@/src/shared/lib/assistant-review-topic';

type AssistantReviewInput = {
  topic?: AssistantReviewTopic;
  question?: string;
  language: AssistantReviewLanguage;
  reason: AssistantReviewReason;
  countQuestion?: boolean;
};

/** The storefront response must not fail just because optional review storage is unavailable. */
export async function recordAssistantReview({topic, question, language, reason, countQuestion = false}: AssistantReviewInput): Promise<boolean> {
  const key = assistantReviewQuestionKey(isAssistantReviewTopic(topic) ? topic : '', question, reason);
  return saveAssistantReview(language, reason, key, countQuestion);
}

export async function recordAssistantQuestion(language: AssistantReviewLanguage): Promise<boolean> {
  return saveAssistantReview(language, null, '', true);
}

async function saveAssistantReview(language: AssistantReviewLanguage, reason: AssistantReviewReason | null, key: string, countQuestion: boolean): Promise<boolean> {
  try {
    await prisma.$executeRaw`
      WITH expired AS (
        DELETE FROM europerfume_internal.assistant_review
        WHERE review_day <= (statement_timestamp() AT TIME ZONE 'Europe/Berlin')::date - 30
      )
      INSERT INTO europerfume_internal.assistant_review AS existing (review_day, language, reason, question, hits)
      SELECT (statement_timestamp() AT TIME ZONE 'Europe/Berlin')::date, ${language}, entry.reason, entry.question, 1
      FROM (VALUES
        (${reason}::text, ${key}),
        (CASE WHEN ${countQuestion} THEN 'question_received'::text END, ''::text)
      ) AS entry(reason, question)
      WHERE entry.reason IS NOT NULL
      ON CONFLICT (review_day, language, reason, question)
      DO UPDATE SET hits = LEAST(existing.hits + 1, 1000000)
    `;
    return true;
  } catch {
    // No original question, identifiers, connection details, or error object in logs.
    console.warn('[store-assistant] review storage unavailable');
    return false;
  }
}
