-- Aplicação manual coordenada com a versão do backend que gera cupons a 10%.
-- Não altera pagamentos, históricos ou preferências do Mercado Pago.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
LOCK TABLE public.cupons_desconto IN ACCESS EXCLUSIVE MODE;
ALTER TABLE public.cupons_desconto ALTER COLUMN percentual_desconto SET DEFAULT 10;
UPDATE public.cupons_desconto
   SET percentual_desconto = 10
 WHERE percentual_desconto IS DISTINCT FROM 10;
COMMIT;
