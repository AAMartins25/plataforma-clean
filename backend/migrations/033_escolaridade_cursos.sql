-- Preserva os cursos existentes com escolaridade NULL.
-- Aplicar manualmente antes do deploy do backend, em uma única sessão.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
SET LOCAL search_path = pg_catalog, public;
LOCK TABLE public.cursos IN ACCESS EXCLUSIVE MODE;

CREATE TEMP TABLE m033_referencia (
  escolaridade varchar(32),
  CONSTRAINT m033_check CHECK (escolaridade IS NULL OR escolaridade IN
    ('Nível Superior', 'Nível Médio', 'Nível Fundamental', 'Nível Fundamental incompleto'))
) ON COMMIT DROP;

DO $migracao$
DECLARE
  coluna smallint;
  expressao text;
  esperada text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = 'public.cursos'::regclass
                 AND attname = 'escolaridade' AND NOT attisdropped) THEN
    ALTER TABLE public.cursos ADD COLUMN escolaridade varchar(32);
  END IF;

  SELECT a.attnum INTO coluna FROM pg_attribute a
   WHERE a.attrelid = 'public.cursos'::regclass AND a.attname = 'escolaridade'
     AND NOT a.attisdropped AND a.atttypid = 'character varying'::regtype
     AND a.atttypmod = 36 AND NOT a.attnotnull AND NOT a.atthasdef;
  IF coluna IS NULL THEN
    RAISE EXCEPTION 'Coluna cursos.escolaridade incompatível';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_constraint c WHERE c.conrelid = 'public.cursos'::regclass
             AND c.contype = 'c' AND coluna = ANY(c.conkey)
             AND c.conname <> 'ck_cursos_escolaridade') THEN
    RAISE EXCEPTION 'Outra constraint de escolaridade requer revisão';
  END IF;
  SELECT pg_get_expr(c.conbin, c.conrelid) INTO esperada
    FROM pg_constraint c WHERE c.conrelid = 'm033_referencia'::regclass AND c.conname = 'm033_check';
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.cursos'::regclass
             AND conname = 'ck_cursos_escolaridade') THEN
    SELECT pg_get_expr(c.conbin, c.conrelid) INTO expressao FROM pg_constraint c
     WHERE c.conrelid = 'public.cursos'::regclass AND c.conname = 'ck_cursos_escolaridade'
       AND c.contype = 'c' AND NOT c.connoinherit AND c.convalidated
       AND c.conkey = ARRAY[coluna]::smallint[];
    IF expressao IS DISTINCT FROM esperada THEN
      RAISE EXCEPTION 'Constraint de escolaridade incompatível';
    END IF;
  ELSE
    ALTER TABLE public.cursos ADD CONSTRAINT ck_cursos_escolaridade
      CHECK (escolaridade IS NULL OR escolaridade IN
        ('Nível Superior', 'Nível Médio', 'Nível Fundamental', 'Nível Fundamental incompleto'));
  END IF;
END
$migracao$;
COMMIT;
