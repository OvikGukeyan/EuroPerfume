import 'server-only';

import prisma from '@/prisma/prisma-client';
import type {AssistantReviewLanguage, AssistantReviewReason} from '@/src/shared/lib/assistant-review-privacy';
import {isAssistantReviewTopic,type AssistantReviewTopic} from '@/src/shared/lib/assistant-review-topic';

type AssistantReviewInput = {
  topic?: AssistantReviewTopic;
  language: AssistantReviewLanguage;
  reason: AssistantReviewReason;
};

/** The storefront response must not fail just because optional review storage is unavailable. */
export async function recordAssistantReview({topic, language, reason}: AssistantReviewInput): Promise<boolean> {
  // Keep the existing question column as a legacy key; it now accepts only fixed codes.
  const category = reason === 'unresolved' && isAssistantReviewTopic(topic) ? topic : '';
  try {
    await prisma.$executeRaw`
      WITH expired AS (
        DELETE FROM europerfume_internal.assistant_review
        WHERE review_day <= (statement_timestamp() AT TIME ZONE 'Europe/Berlin')::date - 30
      )
      INSERT INTO europerfume_internal.assistant_review AS existing (review_day, language, reason, question, hits)
      VALUES ((statement_timestamp() AT TIME ZONE 'Europe/Berlin')::date, ${language}, ${reason}, ${category}, 1)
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
