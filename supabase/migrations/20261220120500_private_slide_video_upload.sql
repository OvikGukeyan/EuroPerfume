-- Additive admin-only upload buffer. The application opens this through its
-- existing privileged Prisma connection; no database API role receives access.
CREATE SCHEMA IF NOT EXISTS europerfume_internal;
CREATE TABLE europerfume_internal.slide_video_asset (
  id uuid PRIMARY KEY,
  owner_id integer NOT NULL,
  byte_size integer NOT NULL CHECK (byte_size BETWEEN 32 AND 20971520),
  bytes_uploaded integer NOT NULL DEFAULT 0 CHECK (bytes_uploaded BETWEEN 0 AND byte_size),
  created_at timestamptz NOT NULL DEFAULT now(),
  verified_at timestamptz,
  first_published_at timestamptz,
  detached_at timestamptz,
  CHECK (verified_at IS NULL OR bytes_uploaded=byte_size),
  CHECK (first_published_at IS NULL OR verified_at IS NOT NULL),
  CHECK (detached_at IS NULL OR first_published_at IS NOT NULL)
);
CREATE TABLE europerfume_internal.slide_video_chunk (
  asset_id uuid NOT NULL REFERENCES europerfume_internal.slide_video_asset(id) ON DELETE CASCADE,
  chunk_index integer NOT NULL CHECK (chunk_index BETWEEN 0 AND 19),
  data bytea NOT NULL CHECK (octet_length(data) BETWEEN 1 AND 1048576),
  PRIMARY KEY (asset_id, chunk_index)
);
CREATE INDEX slide_video_pending_created_idx ON europerfume_internal.slide_video_asset(created_at) WHERE first_published_at IS NULL;
CREATE INDEX slide_video_detached_idx ON europerfume_internal.slide_video_asset(detached_at) WHERE detached_at IS NOT NULL;
ALTER TABLE europerfume_internal.slide_video_asset ENABLE ROW LEVEL SECURITY;
ALTER TABLE europerfume_internal.slide_video_chunk ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON europerfume_internal.slide_video_asset,europerfume_internal.slide_video_chunk FROM PUBLIC, anon, authenticated, service_role;
