CREATE TABLE public.vocab_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  word text NOT NULL CHECK (char_length(word) BETWEEN 1 AND 200),
  reading text NOT NULL DEFAULT '' CHECK (char_length(reading) <= 200),
  meaning text NOT NULL DEFAULT '' CHECK (char_length(meaning) <= 500),
  example text NOT NULL DEFAULT '' CHECK (char_length(example) <= 1000),
  example_zh text NOT NULL DEFAULT '' CHECK (char_length(example_zh) <= 1000),
  stage int NOT NULL DEFAULT 0 CHECK (stage BETWEEN 0 AND 6),
  due_at timestamptz NOT NULL DEFAULT now(),
  correct_count int NOT NULL DEFAULT 0,
  wrong_count int NOT NULL DEFAULT 0,
  last_result text CHECK (last_result IN ('good','again')),
  last_reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, word, reading)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vocab_cards TO authenticated;
GRANT ALL ON public.vocab_cards TO service_role;
ALTER TABLE public.vocab_cards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own cards select" ON public.vocab_cards FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own cards insert" ON public.vocab_cards FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own cards update" ON public.vocab_cards FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own cards delete" ON public.vocab_cards FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX vocab_cards_user_due ON public.vocab_cards (user_id, due_at);

CREATE OR REPLACE FUNCTION public.touch_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;
CREATE TRIGGER vocab_cards_touch BEFORE UPDATE ON public.vocab_cards FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  key_hash text NOT NULL UNIQUE,
  prefix text NOT NULL,
  label text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz
);
GRANT SELECT, DELETE ON public.api_keys TO authenticated;
GRANT ALL ON public.api_keys TO service_role;
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own keys select" ON public.api_keys FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own keys delete" ON public.api_keys FOR DELETE TO authenticated USING (auth.uid() = user_id);