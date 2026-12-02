-- Optional isolated test environment only. Not a production migration.
-- Do not apply to the shared shop DB while the owner is testing the protected preview.
CREATE TABLE public."AssistantPreviewHistory" (
  "userId" integer PRIMARY KEY REFERENCES public."User" (id) ON DELETE CASCADE,
  threads jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(threads) = 'array'),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public."AssistantPreviewHistory" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."AssistantPreviewHistory" FROM PUBLIC, anon, authenticated;
