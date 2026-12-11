-- Aplicação manual coordenada com o backend que gera cupons a 12%.
-- Não altera pagamentos, históricos ou preferências do Mercado Pago.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
LOCK TABLE public.cupons_desconto IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_trigger t
               WHERE t.tgrelid = 'public.cupons_desconto'::regclass
                 AND NOT t.tgisinternal AND t.tgenabled <> 'D') THEN
        RAISE EXCEPTION 'Trigger de usuário habilitada em cupons_desconto';
    END IF;
END $$;
ALTER TABLE public.cupons_desconto ALTER COLUMN percentual_desconto SET DEFAULT 12;
UPDATE public.cupons_desconto
   SET percentual_desconto = 12
 WHERE percentual_desconto IS DISTINCT FROM 12;
COMMIT;
