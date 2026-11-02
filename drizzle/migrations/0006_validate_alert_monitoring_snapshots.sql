CREATE FUNCTION public.validate_alert_snapshot() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE a jsonb; date_text text; parsed date;
BEGIN
 IF length(NEW.webhook_ciphertext) > 6000 OR NEW.webhook_ciphertext !~ '^[A-Za-z0-9+/=]+\.[A-Za-z0-9+/=]+$' THEN RAISE EXCEPTION 'Invalid encrypted webhook'; END IF;
 IF length(NEW.webhook_host) > 253 THEN RAISE EXCEPTION 'Invalid provider host'; END IF;
 FOR a IN SELECT value FROM jsonb_array_elements(NEW.assets) LOOP
  IF jsonb_typeof(a) <> 'object' OR coalesce(length(a->>'asset_key'),0) NOT BETWEEN 1 AND 1000 OR coalesce(length(a->>'product'),0) NOT BETWEEN 1 AND 200 OR coalesce(length(a->>'version'),0) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'Invalid monitored asset'; END IF;
  FOREACH date_text IN ARRAY ARRAY[a->>'eol_date',a->>'waiver_expires'] LOOP
   IF date_text IS NOT NULL THEN
    IF date_text !~ '^\d{4}-\d{2}-\d{2}$' THEN RAISE EXCEPTION 'Invalid lifecycle date'; END IF;
    parsed := date_text::date;
    IF to_char(parsed,'YYYY-MM-DD') <> date_text THEN RAISE EXCEPTION 'Invalid calendar date'; END IF;
   END IF;
  END LOOP;
 END LOOP;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.validate_alert_snapshot() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER validate_alert_snapshot BEFORE INSERT OR UPDATE ON public.alert_subscriptions FOR EACH ROW EXECUTE FUNCTION public.validate_alert_snapshot();
