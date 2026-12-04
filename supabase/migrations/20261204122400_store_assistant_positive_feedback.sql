-- Product ratings are anonymous aggregate counts, using an empty question key.
-- Keep earlier events and grants/RLS unchanged.
ALTER TABLE europerfume_internal.assistant_review
  DROP CONSTRAINT IF EXISTS assistant_review_reason_check,
  ADD CONSTRAINT assistant_review_reason_check
    CHECK (reason IN ('unresolved', 'request_error', 'negative_feedback', 'positive_feedback'));
