CREATE TABLE public.alert_subscriptions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL DEFAULT auth.uid() UNIQUE,
 channel text NOT NULL DEFAULT 'slack' CHECK (channel IN ('slack','teams','discord')),
 webhook_ciphertext text NOT NULL, webhook_host text NOT NULL,
 thresholds integer[] NOT NULL DEFAULT ARRAY[180,90,60,30,0] CHECK (cardinality(thresholds) BETWEEN 1 AND 5 AND thresholds <@ ARRAY[180,90,60,30,0]),
 assets jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(assets) = 'array' AND jsonb_array_length(assets) <= 200),
 is_active boolean NOT NULL DEFAULT true, updated_at timestamptz NOT NULL DEFAULT now(), last_test_at timestamptz
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.alert_subscriptions TO authenticated;
GRANT ALL ON public.alert_subscriptions TO service_role;
ALTER TABLE public.alert_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners manage alerts" ON public.alert_subscriptions FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE TABLE public.alert_deliveries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), subscription_id uuid NOT NULL REFERENCES public.alert_subscriptions(id) ON DELETE CASCADE,
 owner_id uuid NOT NULL, asset_key text NOT NULL, product text NOT NULL, version text NOT NULL, eol_date date NOT NULL,
 threshold_hit integer NOT NULL, channel text NOT NULL, status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sending','delivered','failed','cancelled')),
 attempts integer NOT NULL DEFAULT 0, attempted_at timestamptz, delivered_at timestamptz, error text, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(subscription_id,asset_key,eol_date,threshold_hit,channel)
);
GRANT SELECT ON public.alert_deliveries TO authenticated;
GRANT ALL ON public.alert_deliveries TO service_role;
ALTER TABLE public.alert_deliveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read deliveries" ON public.alert_deliveries FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE INDEX alert_deliveries_queue ON public.alert_deliveries(status,created_at);
COMMENT ON TABLE public.alert_subscriptions IS 'Explicit opt-in minimal monitoring snapshots. Webhook credentials encrypted by server; no raw upload or waiver approver details.';
CREATE FUNCTION public.claim_eol_alerts() RETURNS TABLE(delivery_id uuid, webhook_ciphertext text, channel text, product text, version text, eol_date date) LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 INSERT INTO public.alert_deliveries(subscription_id,owner_id,asset_key,product,version,eol_date,threshold_hit,channel)
 SELECT s.id,s.owner_id,a->>'asset_key',a->>'product',a->>'version',(a->>'eol_date')::date,t.tier,s.channel
 FROM public.alert_subscriptions s CROSS JOIN LATERAL jsonb_array_elements(s.assets) a
 CROSS JOIN LATERAL (SELECT CASE WHEN (a->>'eol_date')::date <= (now() AT TIME ZONE 'UTC')::date THEN CASE WHEN 0 = ANY(s.thresholds) THEN 0 END ELSE (SELECT min(n) FROM unnest(s.thresholds) n WHERE n > 0 AND (a->>'eol_date')::date - (now() AT TIME ZONE 'UTC')::date <= n) END tier) t
 LEFT JOIN public.inventory_action_status st ON st.owner_id=s.owner_id AND st.asset_key=a->>'asset_key'
 WHERE s.is_active AND a->>'eol_date' IS NOT NULL AND t.tier IS NOT NULL AND coalesce(st.status,'Planned') <> 'Remediated'
 AND (a->>'waiver_expires' IS NULL OR (a->>'waiver_expires')::date < (now() AT TIME ZONE 'UTC')::date)
 ON CONFLICT DO NOTHING;
 -- Retire queued alerts whose inventory, dates, waiver, or action changed since enqueue.
 UPDATE public.alert_deliveries d SET status='cancelled' WHERE d.status IN ('pending','failed','sending') AND NOT EXISTS (
 SELECT 1 FROM public.alert_subscriptions s CROSS JOIN LATERAL jsonb_array_elements(s.assets) a
 LEFT JOIN public.inventory_action_status st ON st.owner_id=s.owner_id AND st.asset_key=a->>'asset_key'
 WHERE s.id=d.subscription_id AND s.is_active AND s.channel=d.channel AND a->>'asset_key'=d.asset_key AND (a->>'eol_date')::date=d.eol_date
 AND d.threshold_hit=ANY(s.thresholds) AND coalesce(st.status,'Planned') <> 'Remediated'
 AND (a->>'waiver_expires' IS NULL OR (a->>'waiver_expires')::date < (now() AT TIME ZONE 'UTC')::date));
 RETURN QUERY WITH candidates AS (
 SELECT d.id FROM public.alert_deliveries d WHERE d.attempts < 3 AND (d.status='pending' OR (d.status='failed' AND d.attempted_at < now()-interval '1 hour') OR (d.status='sending' AND d.attempted_at < now()-interval '10 minutes')) ORDER BY d.created_at FOR UPDATE SKIP LOCKED LIMIT 6
 ), claimed AS (UPDATE public.alert_deliveries d SET status='sending',attempts=d.attempts+1,attempted_at=now() FROM candidates c WHERE d.id=c.id RETURNING d.*)
 SELECT c.id,s.webhook_ciphertext,s.channel,c.product,c.version,c.eol_date FROM claimed c JOIN public.alert_subscriptions s ON s.id=c.subscription_id;
END $$;
REVOKE ALL ON FUNCTION public.claim_eol_alerts() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_eol_alerts() TO service_role;
CREATE FUNCTION public.claim_alert_test() RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path = public AS $$
 WITH claimed AS (UPDATE public.alert_subscriptions SET last_test_at=now() WHERE owner_id=auth.uid() AND (last_test_at IS NULL OR last_test_at < now()-interval '1 minute') RETURNING id) SELECT EXISTS(SELECT 1 FROM claimed);
$$;
REVOKE ALL ON FUNCTION public.claim_alert_test() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.claim_alert_test() TO authenticated;
