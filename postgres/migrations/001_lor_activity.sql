-- Run once in the Supabase SQL Editor before deploying the timeline API.
-- Safe to rerun. Existing requests receive only events with known timestamps.
BEGIN;

CREATE TABLE IF NOT EXISTS public.lor_activity (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lor_id UUID NOT NULL REFERENCES public.lor_requests(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'submitted', 'changes_requested', 'approved', 'rejected', 'withdrawn',
    'pdf_generated', 'stamped_copy_uploaded', 'admission_proof_uploaded'
  )),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_lor_activity_request_time
  ON public.lor_activity(lor_id, occurred_at, id);
ALTER TABLE public.lor_activity ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.lor_activity FROM anon, authenticated;
GRANT SELECT ON public.lor_activity TO service_role;

-- Backfill the original submission and the last known decision only.
INSERT INTO public.lor_activity (lor_id, event_type, occurred_at)
SELECT r.id, e.event_type, e.occurred_at
FROM public.lor_requests r
CROSS JOIN LATERAL (VALUES
  ('submitted', r.created_at),
  (CASE WHEN r.status::text = 'approved' THEN 'approved'
        WHEN r.status::text = 'rejected' THEN 'rejected'
        WHEN r.status::text = 'withdrawn' THEN 'withdrawn' END,
   CASE WHEN r.status::text = 'withdrawn' THEN r.withdrawn_at
        WHEN r.status::text = 'approved' THEN coalesce(r.decision_at, r.approved_at)
        WHEN r.status::text = 'rejected' THEN r.decision_at END),
  (CASE WHEN r.status::text = 'approved' AND r.pdf_url IS NOT NULL THEN 'pdf_generated' END,
   CASE WHEN r.status::text = 'approved' AND r.pdf_url IS NOT NULL THEN r.approved_at END)
) AS e(event_type, occurred_at)
WHERE r.purpose NOT IN ('Placement', 'Internship')
  AND coalesce(r.letter_template, '') NOT IN ('placement_cell', 'lor_hard_copy', 'admission_doc')
  AND e.event_type IS NOT NULL AND e.occurred_at IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM public.lor_activity a WHERE a.lor_id = r.id);

-- Capture successful database changes in the same transaction as the request.
CREATE OR REPLACE FUNCTION public.record_lor_activity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  parent_id TEXT;
  doc_event TEXT;
BEGIN
  IF NEW.letter_template IN ('lor_hard_copy', 'admission_doc') THEN
    IF TG_OP = 'UPDATE' THEN
      IF NEW.pdf_url IS NOT DISTINCT FROM OLD.pdf_url THEN RETURN NEW; END IF;
    END IF;
    BEGIN
      parent_id := (NEW.additional_info::jsonb)->>'lor_request_id';
    EXCEPTION WHEN invalid_text_representation THEN
      RETURN NEW;
    END;
    doc_event := CASE WHEN NEW.letter_template = 'lor_hard_copy'
      THEN 'stamped_copy_uploaded' ELSE 'admission_proof_uploaded' END;
    INSERT INTO public.lor_activity (lor_id, event_type, occurred_at)
      SELECT r.id, doc_event, clock_timestamp() FROM public.lor_requests r
      WHERE r.id::text = parent_id AND r.student_id = NEW.student_id
        AND r.purpose NOT IN ('Placement', 'Internship');
    RETURN NEW;
  END IF;
  IF NEW.purpose IN ('Placement', 'Internship') OR NEW.letter_template = 'placement_cell' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.lor_activity (lor_id, event_type, occurred_at)
      VALUES (NEW.id, 'submitted', coalesce(NEW.created_at, now()));
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status::text = 'pending' AND OLD.status::text = 'approved' THEN
      INSERT INTO public.lor_activity (lor_id, event_type) VALUES (NEW.id, 'changes_requested');
    ELSIF NEW.status::text IN ('approved', 'rejected', 'withdrawn') THEN
      INSERT INTO public.lor_activity (lor_id, event_type, occurred_at)
        VALUES (NEW.id, NEW.status::text,
          coalesce(CASE WHEN NEW.status::text = 'withdrawn' THEN NEW.withdrawn_at ELSE NEW.decision_at END, now()));
      IF NEW.status::text = 'approved' AND NEW.pdf_url IS NOT NULL THEN
        INSERT INTO public.lor_activity (lor_id, event_type, occurred_at)
          VALUES (NEW.id, 'pdf_generated', coalesce(NEW.approved_at, now()));
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.record_lor_activity() FROM PUBLIC;
DROP TRIGGER IF EXISTS lor_activity_record ON public.lor_requests;
CREATE TRIGGER lor_activity_record AFTER INSERT OR UPDATE ON public.lor_requests
  FOR EACH ROW EXECUTE FUNCTION public.record_lor_activity();
COMMIT;
