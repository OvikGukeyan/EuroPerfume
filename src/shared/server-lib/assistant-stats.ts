import 'server-only';

import prisma from '@/prisma/prisma-client';
import {assistantReviewTopics, type AssistantReviewTopic} from '@/src/shared/lib/assistant-review-topic';

export type AssistantStatsDay = {
  day: string;
  received: number;
  receiving: boolean;
  partial: boolean;
  ru: number;
  de: number;
  unresolved: number;
  errors: number;
  positive: number;
  negative: number;
};
type Example = {topic: AssistantReviewTopic | null; excerpt: string | null; hits: number};

// Production began counting on 6 December 2026, partway through the Berlin day.
const assistantCountStarted = '2026-12-06T14:18:10.306Z';

export async function readAssistantStats(days: 1 | 7 | 30) {
  const [daily, examples] = await Promise.all([
    prisma.$queryRaw<AssistantStatsDay[]>`
      WITH bounds AS (
        SELECT (statement_timestamp() AT TIME ZONE 'Europe/Berlin')::date AS today,
          (${assistantCountStarted}::timestamptz AT TIME ZONE 'Europe/Berlin')::date AS first_day
      ), daily AS (
        SELECT review_day,
          sum(hits) FILTER (WHERE reason = 'question_received') AS received,
          sum(hits) FILTER (WHERE reason = 'question_received' AND language = 'ru') AS ru,
          sum(hits) FILTER (WHERE reason = 'question_received' AND language = 'de') AS de,
          sum(hits) FILTER (WHERE reason = 'unresolved') AS unresolved,
          sum(hits) FILTER (WHERE reason = 'request_error') AS errors,
          sum(hits) FILTER (WHERE reason = 'positive_feedback') AS positive,
          sum(hits) FILTER (WHERE reason = 'negative_feedback') AS negative
        FROM europerfume_internal.assistant_review, bounds
        WHERE review_day BETWEEN today - (${days}::int - 1) AND today
          AND NOT (review_day = DATE '2026-12-04' AND language = 'ru' AND reason = 'unresolved' AND question = 'v1|topic:product-details|какие ноты ювелирный сертификат')
          AND NOT (review_day = DATE '2026-12-03' AND language = 'ru' AND reason = 'negative_feedback' AND question = 'атласный ювелирный мандарин')
        GROUP BY review_day
      )
      SELECT to_char(today - n, 'YYYY-MM-DD') AS day,
        today - n >= first_day AS receiving,
        today - n = first_day AS partial,
        coalesce(received,0)::int AS received, coalesce(ru,0)::int AS ru, coalesce(de,0)::int AS de,
        coalesce(unresolved,0)::int AS unresolved, coalesce(errors,0)::int AS errors,
        coalesce(positive,0)::int AS positive, coalesce(negative,0)::int AS negative
      FROM bounds CROSS JOIN generate_series(0,${days}::int - 1) AS series(n)
      LEFT JOIN daily ON review_day = today - n
      ORDER BY n
    `,
    prisma.$queryRaw<Example[]>`
      WITH reduced AS (
        SELECT hits, CASE
          WHEN question ~ '^v1[|]topic:(catalog-name|recommendation|product-details|availability|price-or-format|store-help|other)[|][[:alpha:] ]{2,160}$'
            THEN split_part(question,'|',2)
          WHEN question = ANY(string_to_array(${assistantReviewTopics.join('|')}, '|')) THEN question
        END AS topic,
        CASE WHEN question ~ '^v1[|]topic:(catalog-name|recommendation|product-details|availability|price-or-format|other)[|][[:alpha:] ]{2,160}$'
          THEN split_part(question,'|',3) END AS excerpt
        FROM europerfume_internal.assistant_review
        WHERE reason='unresolved'
          AND review_day BETWEEN (statement_timestamp() AT TIME ZONE 'Europe/Berlin')::date - (${days}::int - 1)
                             AND (statement_timestamp() AT TIME ZONE 'Europe/Berlin')::date
          AND NOT (review_day = DATE '2026-12-04' AND language = 'ru' AND question = 'v1|topic:product-details|какие ноты ювелирный сертификат')
      )
      SELECT topic, excerpt, sum(hits)::int AS hits
      FROM reduced GROUP BY topic, excerpt ORDER BY hits DESC, topic, excerpt LIMIT 30
    `
  ]);
  return {daily, examples};
}
