-- Aggregate sends from approved Shopify email automations only; no contact data.
CREATE SCHEMA IF NOT EXISTS europerfume_internal;

CREATE TABLE IF NOT EXISTS europerfume_internal.omnisend_report_snapshot (
  slot timestamptz PRIMARY KEY,
  status text NOT NULL DEFAULT 'claimed'
    CHECK (status IN ('claimed', 'ok', 'credentials', 'limited', 'request', 'provider', 'network', 'invalid_response')),
  hour_from timestamptz,
  hour_to timestamptz,
  completed_at timestamptz,
  counts jsonb,
  CHECK ((status = 'claimed') = (completed_at IS NULL)),
  CHECK ((status = 'ok') = (counts IS NOT NULL)),
  CHECK (counts IS NULL OR jsonb_typeof(counts) = 'array'),
  CHECK ((status = 'claimed') = (hour_from IS NULL AND hour_to IS NULL)),
  CHECK (hour_from IS NULL OR hour_to - hour_from = interval '48 hours')
);

ALTER TABLE europerfume_internal.omnisend_report_snapshot ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON europerfume_internal.omnisend_report_snapshot FROM PUBLIC, anon, authenticated, service_role;
