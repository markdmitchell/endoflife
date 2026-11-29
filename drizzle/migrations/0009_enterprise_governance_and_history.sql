-- 1. Append-only Waiver Governance Audit Log
CREATE TABLE public.waiver_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  actor_id uuid NOT NULL DEFAULT auth.uid(),
  actor_email text NOT NULL CHECK (char_length(actor_email) BETWEEN 1 AND 320),
  action text NOT NULL CHECK (action IN ('approved', 'revoked')),
  fleet_name text NOT NULL CHECK (char_length(fleet_name) BETWEEN 1 AND 160),
  deployment_env text NOT NULL CHECK (char_length(deployment_env) BETWEEN 1 AND 200),
  platform text NOT NULL CHECK (char_length(platform) BETWEEN 1 AND 120),
  version text NOT NULL CHECK (char_length(version) BETWEEN 1 AND 80),
  expires_at date,
  compensating_control text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Strictly append-only for authenticated users: NO UPDATE OR DELETE GRANTED
REVOKE ALL ON public.waiver_audit_log FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.waiver_audit_log TO authenticated;
GRANT ALL ON public.waiver_audit_log TO service_role;

ALTER TABLE public.waiver_audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners read waiver audit log" ON public.waiver_audit_log
  FOR SELECT TO authenticated
  USING (owner_id = auth.uid());

CREATE POLICY "Authenticated actors append own waiver audit log" ON public.waiver_audit_log
  FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid() AND actor_id = auth.uid());

CREATE INDEX waiver_audit_log_owner_idx ON public.waiver_audit_log(owner_id, created_at DESC);

COMMENT ON TABLE public.waiver_audit_log IS 'Immutable append-only audit ledger of authenticated risk acceptance waiver approvals and revocations.';

-- 2. Daily Per-Fleet Compliance Burn-Down Snapshots
CREATE TABLE public.fleet_compliance_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  fleet_name text NOT NULL CHECK (char_length(fleet_name) BETWEEN 1 AND 160),
  snapshot_date date NOT NULL DEFAULT CURRENT_DATE,
  grade text NOT NULL CHECK (grade IN ('A', 'B', 'C', 'D', 'F')),
  compliance_score integer NOT NULL CHECK (compliance_score BETWEEN 0 AND 100),
  total_assets integer NOT NULL CHECK (total_assets >= 0),
  critical_eol integer NOT NULL CHECK (critical_eol >= 0),
  cisa_kev_count integer NOT NULL CHECK (cisa_kev_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, fleet_name, snapshot_date)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.fleet_compliance_snapshots TO authenticated;
GRANT ALL ON public.fleet_compliance_snapshots TO service_role;

ALTER TABLE public.fleet_compliance_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners manage compliance snapshots" ON public.fleet_compliance_snapshots
  FOR ALL TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

CREATE INDEX fleet_snapshots_owner_date_idx ON public.fleet_compliance_snapshots(owner_id, snapshot_date ASC);

COMMENT ON TABLE public.fleet_compliance_snapshots IS 'Daily compliance grade and EOL exposure burn-down history across user fleets.';
