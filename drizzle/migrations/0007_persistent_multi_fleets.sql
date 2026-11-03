CREATE TABLE public.fleets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  environment_tag text NOT NULL DEFAULT 'production' CHECK (environment_tag IN ('production', 'staging', 'development', 'core', 'custom')),
  source_type text NOT NULL DEFAULT 'Custom',
  environments jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(environments) = 'array'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, name)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.fleets TO authenticated;
GRANT ALL ON public.fleets TO service_role;

ALTER TABLE public.fleets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners manage fleets" ON public.fleets FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

CREATE INDEX fleets_owner_idx ON public.fleets(owner_id, updated_at DESC);

COMMENT ON TABLE public.fleets IS 'User-scoped named enterprise runtime fleets with inventory environments, tags, and lifecycle snapshots.';
