-- Add an aggregate-only count of accepted chat questions. No question text.
ALTER TABLE europerfume_internal.assistant_review
  DROP CONSTRAINT assistant_review_reason_check,
  ADD CONSTRAINT assistant_review_reason_check
    CHECK (reason IN ('unresolved', 'request_error', 'negative_feedback', 'positive_feedback', 'question_received')),
  ADD CONSTRAINT assistant_review_question_count_only
    CHECK (reason <> 'question_received' OR question = '');
