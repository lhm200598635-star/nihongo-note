CREATE TABLE public.vocab_review_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  card_id uuid NOT NULL REFERENCES public.vocab_cards(id) ON DELETE CASCADE,
  result text NOT NULL CHECK (result IN ('good', 'again')),
  reviewed_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.vocab_review_events TO authenticated;
GRANT ALL ON public.vocab_review_events TO service_role;

ALTER TABLE public.vocab_review_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own review events select"
ON public.vocab_review_events FOR SELECT TO authenticated
USING ((select auth.uid()) = user_id);

CREATE INDEX vocab_review_events_user_reviewed_idx
ON public.vocab_review_events (user_id, reviewed_at DESC);

CREATE INDEX vocab_review_events_card_reviewed_idx
ON public.vocab_review_events (card_id, reviewed_at DESC);

CREATE OR REPLACE FUNCTION public.record_vocab_review_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Preserve the one earlier result that legacy cards still contain before
  -- this review replaces it. Older answers were never stored and are not invented.
  IF OLD.last_reviewed_at IS NOT NULL
    AND OLD.last_result IN ('good', 'again')
    AND NOT EXISTS (
      SELECT 1 FROM public.vocab_review_events
      WHERE card_id = OLD.id AND reviewed_at = OLD.last_reviewed_at
    ) THEN
    INSERT INTO public.vocab_review_events (user_id, card_id, result, reviewed_at)
    VALUES (OLD.user_id, OLD.id, OLD.last_result, OLD.last_reviewed_at);
  END IF;

  IF NEW.last_reviewed_at IS NOT NULL
    AND NEW.last_result IN ('good', 'again')
    AND NEW.last_reviewed_at IS DISTINCT FROM OLD.last_reviewed_at THEN
    INSERT INTO public.vocab_review_events (user_id, card_id, result, reviewed_at)
    VALUES (NEW.user_id, NEW.id, NEW.last_result, NEW.last_reviewed_at);
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.record_vocab_review_event() FROM PUBLIC, anon;

CREATE TRIGGER vocab_cards_record_review_event
AFTER UPDATE OF last_reviewed_at, last_result ON public.vocab_cards
FOR EACH ROW EXECUTE FUNCTION public.record_vocab_review_event();

COMMENT ON TABLE public.vocab_review_events IS 'Private per-answer review history. Legacy cards contribute only their last stored result; older answers are not reconstructable.';