-- Store only reduced shop vocabulary and aggregate counts, never conversations
-- or client identifiers. Read via a trusted internal database connection.
CREATE SCHEMA IF NOT EXISTS europerfume_internal;
REVOKE ALL ON SCHEMA europerfume_internal FROM PUBLIC, anon, authenticated, service_role;
CREATE TABLE europerfume_internal.assistant_review (
  review_day date NOT NULL,
  language text NOT NULL CHECK (language IN ('ru', 'de')),
  reason text NOT NULL CHECK (reason IN ('unresolved', 'request_error', 'negative_feedback')),
  question text NOT NULL CHECK (char_length(question) <= 160),
  hits integer NOT NULL CHECK (hits BETWEEN 1 AND 1000000),
  PRIMARY KEY (review_day, language, reason, question)
);
ALTER TABLE europerfume_internal.assistant_review ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE europerfume_internal.assistant_review FROM PUBLIC, anon, authenticated, service_role;
COMMENT ON TABLE europerfume_internal.assistant_review IS
  'EURO PERFUME internal assistant QA; deduplicated aggregated entries only. Retain 30 Berlin calendar days. Empty question means aggregate-only.';
