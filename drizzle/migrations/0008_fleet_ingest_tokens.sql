CREATE TABLE public.fleet_ingest_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  fleet_id uuid NOT NULL REFERENCES public.fleets(id) ON DELETE CASCADE,
  label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 120),
  provider text NOT NULL DEFAULT 'AWS-SSM' CHECK (provider IN ('AWS-SSM', 'Azure-ARG', 'GCP-CAI', 'ServiceNow', 'Jira-Assets', 'Generic-SBOM')),
  token_prefix text NOT NULL CHECK (char_length(token_prefix) BETWEEN 8 AND 24),
  token_sha256 text NOT NULL UNIQUE CHECK (token_sha256 ~ '^[0-9a-f]{64}$'),
  last_used_at timestamptz,
  last_ingested_count integer NOT NULL DEFAULT 0 CHECK (last_ingested_count >= 0),
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.fleet_ingest_tokens TO authenticated;
GRANT ALL ON public.fleet_ingest_tokens TO service_role;

ALTER TABLE public.fleet_ingest_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners manage fleet ingest tokens" ON public.fleet_ingest_tokens
  FOR ALL TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

CREATE INDEX fleet_ingest_tokens_owner_idx ON public.fleet_ingest_tokens(owner_id, created_at DESC);
CREATE INDEX fleet_ingest_tokens_fleet_idx ON public.fleet_ingest_tokens(fleet_id);

COMMENT ON TABLE public.fleet_ingest_tokens IS 'Owner-scoped SHA-256 hashed bearer tokens authorizing continuous Cloud & CMDB inventory pushes into named fleets.';
