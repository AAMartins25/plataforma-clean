-- Executar manualmente antes de implantar o código compatível.
BEGIN;
LOCK TABLE public.cursos IN SHARE ROW EXCLUSIVE MODE;
DO $$
DECLARE definicao_indice_antigo text;
BEGIN
    SELECT pg_catalog.pg_get_indexdef(i.indexrelid)
      INTO definicao_indice_antigo
      FROM pg_catalog.pg_index i
      JOIN pg_catalog.pg_class idx ON idx.oid = i.indexrelid
      JOIN pg_catalog.pg_namespace ns ON ns.oid = idx.relnamespace
     WHERE ns.nspname = 'public'
       AND idx.relname = 'ux_cursos_nome'
       AND i.indrelid = 'public.cursos'::regclass
       AND i.indisunique AND i.indisvalid AND i.indisready;
    IF definicao_indice_antigo IS DISTINCT FROM
       'CREATE UNIQUE INDEX ux_cursos_nome ON public.cursos USING btree (nome)'
    THEN
        RAISE EXCEPTION 'Índice ux_cursos_nome ausente ou diferente do esperado: %', definicao_indice_antigo;
    END IF;
    IF EXISTS (
        SELECT 1 FROM public.cursos WHERE ativo IS TRUE
        GROUP BY lower(btrim(nome)) HAVING count(*) > 1
    ) THEN
        RAISE EXCEPTION 'Cursos ativos com nomes normalizados duplicados; migration cancelada.';
    END IF;
END
$$;
CREATE UNIQUE INDEX ux_cursos_nome_ativo_normalizado
    ON public.cursos (lower(btrim(nome))) WHERE ativo IS TRUE;
DROP INDEX public.ux_cursos_nome;
COMMIT;
