-- Account chat is private and separate from reduced, opt-in assistant review.
CREATE SCHEMA IF NOT EXISTS europerfume_internal;
REVOKE ALL ON SCHEMA europerfume_internal FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE europerfume_internal.assistant_history_scope (
  owner_id integer PRIMARY KEY REFERENCES public."User" (id) ON DELETE CASCADE,
  generation uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000'
);
CREATE TABLE europerfume_internal.assistant_history_conversation (
  owner_id integer NOT NULL REFERENCES europerfume_internal.assistant_history_scope (owner_id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object' AND octet_length(snapshot::text) <= 98304),
  PRIMARY KEY (owner_id, conversation_id)
);
CREATE INDEX assistant_history_conversation_recent ON europerfume_internal.assistant_history_conversation
  (owner_id, updated_at DESC, conversation_id);
CREATE INDEX assistant_history_conversation_expiry ON europerfume_internal.assistant_history_conversation(updated_at);

ALTER TABLE europerfume_internal.assistant_history_scope ENABLE ROW LEVEL SECURITY;
ALTER TABLE europerfume_internal.assistant_history_conversation ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE europerfume_internal.assistant_history_scope FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TABLE europerfume_internal.assistant_history_conversation FROM PUBLIC, anon, authenticated, service_role;

COMMENT ON TABLE europerfume_internal.assistant_history_scope IS 'Owner-bound generation rotates on clear to invalidate prior browser snapshots.';
COMMENT ON TABLE europerfume_internal.assistant_history_conversation IS 'Owner-only assistant chat history; served for up to 30 days, newest 12 conversations.';
