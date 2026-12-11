# Migration 036 — cupons com 12%

Execução manual posterior, somente após confirmar o projeto de produção e a versão do backend. Não executar automaticamente no deploy. A migration altera apenas `public.cupons_desconto.percentual_desconto` e seu DEFAULT; a 034 e `backup_cupons_034` permanecem intactos.

## Ordem operacional

1. No SQL Editor do Supabase do projeto correto, execute as consultas preliminares. Confira se `backup_cupons_036` ainda não existe, examine as triggers e os dados; se houver triggers de usuário habilitadas, pare e investigue. Confirme também o estado das migrations anteriores necessárias ao backend.
2. Suspenda operacionalmente a geração e as alterações administrativas de cupons. Não suspenda checkouts, webhooks ou processamento de pagamentos.
3. Faça o deploy manual do backend que contém a 036; aguarde estar saudável e confira logs. Até a migration, novos cupons seriam 12% e os demais manteriam seu percentual, razão pela qual a suspensão administrativa deve começar antes do deploy.
4. Crie e confira o backup abaixo. Execute em seguida o bloco transacional equivalente à 036 com as verificações adicionais. O bloqueio exclusivo da tabela pode fazer validações de cupom aguardarem; se houver timeout ou erro, não assuma sucesso: confira o estado e investigue antes de repetir.
5. Confira os resultados posteriores, valide apenas a aplicação de um cupom elegível sem concluir compra ou criar pagamento real e retome as operações administrativas.

Páginas abertas antes da troca podem exibir prévia de 10% enquanto um novo checkout recalcula 12%; recarregue-as e aplique o cupom novamente. Preferências já criadas mantêm seus valores e não serão canceladas. Nova tentativa pode gerar outra preferência. Este roteiro não garante atualização automática de páginas já abertas. Não usar manutenção geral ou pausa financeira. O backup no mesmo banco não substitui backup externo verificável. Não informe códigos, dados pessoais ou credenciais em relatórios.

## 1. Consultas preliminares somente de leitura

```sql
SELECT current_database() AS banco, current_user AS usuario, current_timestamp AS consultado_em;
SELECT count(*) AS total_cupons FROM public.cupons_desconto;
SELECT percentual_desconto, ativo,
       CASE WHEN vendedor_id IS NULL THEN 'sem vendedor' ELSE 'com vendedor' END AS vinculo,
       count(*) AS quantidade
FROM public.cupons_desconto
GROUP BY percentual_desconto, ativo, (vendedor_id IS NULL)
ORDER BY percentual_desconto, ativo, vinculo;
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema='public' AND table_name='cupons_desconto' AND column_name='percentual_desconto';
SELECT t.tgname, pg_get_triggerdef(t.oid) AS definicao
FROM pg_trigger t
WHERE t.tgrelid='public.cupons_desconto'::regclass AND NOT t.tgisinternal AND t.tgenabled <> 'D'
ORDER BY t.tgname;
SELECT status, count(*) AS quantidade FROM public.pagamentos
WHERE codigo_cupom IS NOT NULL GROUP BY status ORDER BY status;
SELECT nspname FROM pg_namespace WHERE nspname IN ('backup_cupons_034','backup_cupons_036') ORDER BY nspname;
```

## 2. Backup exclusivo

Execute o bloco completo. `CREATE SCHEMA` falha se o nome já existir, sem sobrescrever o backup. Somente o proprietário/administradores do banco devem ter acesso ao esquema; revise privilégios herdados e configuração de exposição da API no ambiente. Nunca exponha o backup pela API.

```sql
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
LOCK TABLE public.cupons_desconto IN ACCESS EXCLUSIVE MODE;
CREATE SCHEMA backup_cupons_036;
REVOKE ALL ON SCHEMA backup_cupons_036 FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN
        EXECUTE 'REVOKE ALL ON SCHEMA backup_cupons_036 FROM anon';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN
        EXECUTE 'REVOKE ALL ON SCHEMA backup_cupons_036 FROM authenticated';
    END IF;
END $$;
CREATE TABLE backup_cupons_036.cupons_antes AS SELECT * FROM public.cupons_desconto;
CREATE TABLE backup_cupons_036.metadados AS
SELECT current_timestamp AS criado_em, current_database() AS banco, current_user AS usuario,
       (SELECT pg_get_expr(d.adbin, d.adrelid)
          FROM pg_attribute a LEFT JOIN pg_attrdef d
            ON d.adrelid=a.attrelid AND d.adnum=a.attnum
         WHERE a.attrelid='public.cupons_desconto'::regclass
           AND a.attname='percentual_desconto' AND NOT a.attisdropped) AS default_sql_anterior,
       (SELECT count(*) FROM public.cupons_desconto) AS quantidade_cupons;
COMMIT;
```

```sql
SELECT * FROM backup_cupons_036.metadados;
SELECT (SELECT count(*) FROM public.cupons_desconto) AS atuais,
       (SELECT count(*) FROM backup_cupons_036.cupons_antes) AS backup;
SELECT count(*) AS linhas_diferentes
FROM public.cupons_desconto atual
FULL JOIN backup_cupons_036.cupons_antes antes USING (id)
WHERE atual.id IS NULL OR antes.id IS NULL OR to_jsonb(atual) IS DISTINCT FROM to_jsonb(antes);
```

As quantidades devem coincidir e `linhas_diferentes` deve ser zero. Caso contrário, interrompa e investigue. Não apague ou substitua o backup para repetir a operação.

## 3. Migration transacional com verificações

O bloco é equivalente à migration 036, com verificações extras de segurança. Cole e execute **todo o bloco** em uma única sessão. Um erro aborta a transação; não execute o restante isoladamente. Não execute também o arquivo 036 separadamente nesta operação.

```sql
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
LOCK TABLE public.cupons_desconto IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_trigger t
               WHERE t.tgrelid='public.cupons_desconto'::regclass
                 AND NOT t.tgisinternal AND t.tgenabled <> 'D') THEN
        RAISE EXCEPTION 'Trigger de usuário habilitada em cupons_desconto';
    END IF;
    IF EXISTS (SELECT 1 FROM public.cupons_desconto atual
               FULL JOIN backup_cupons_036.cupons_antes antes USING (id)
               WHERE atual.id IS NULL OR antes.id IS NULL
                  OR to_jsonb(atual) IS DISTINCT FROM to_jsonb(antes)) THEN
        RAISE EXCEPTION 'Cupons divergem do backup';
    END IF;
    IF (SELECT count(*) FROM backup_cupons_036.metadados) <> 1 OR
       (SELECT default_sql_anterior FROM backup_cupons_036.metadados) IS DISTINCT FROM
       (SELECT pg_get_expr(d.adbin,d.adrelid) FROM pg_attribute a
        LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum
        WHERE a.attrelid='public.cupons_desconto'::regclass
          AND a.attname='percentual_desconto' AND NOT a.attisdropped) THEN
        RAISE EXCEPTION 'Padrão SQL diverge do backup';
    END IF;
END $$;
ALTER TABLE public.cupons_desconto ALTER COLUMN percentual_desconto SET DEFAULT 12;
UPDATE public.cupons_desconto SET percentual_desconto=12
WHERE percentual_desconto IS DISTINCT FROM 12;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.cupons_desconto WHERE percentual_desconto IS DISTINCT FROM 12) THEN
        RAISE EXCEPTION 'Percentual divergente';
    END IF;
    IF EXISTS (SELECT 1 FROM public.cupons_desconto atual
               FULL JOIN backup_cupons_036.cupons_antes antes USING (id)
               WHERE atual.id IS NULL OR antes.id IS NULL
                  OR (to_jsonb(atual)-'percentual_desconto') IS DISTINCT FROM
                     (to_jsonb(antes)-'percentual_desconto')) THEN
        RAISE EXCEPTION 'Outro campo de cupom foi alterado';
    END IF;
END $$;
COMMIT;
```

## 4. Conferências posteriores

```sql
SELECT count(*) AS total_cupons,
       count(*) FILTER (WHERE percentual_desconto IS DISTINCT FROM 12) AS fora_de_12
FROM public.cupons_desconto;
SELECT percentual_desconto, ativo,
       CASE WHEN vendedor_id IS NULL THEN 'sem vendedor' ELSE 'com vendedor' END AS vinculo,
       count(*) AS quantidade
FROM public.cupons_desconto GROUP BY percentual_desconto, ativo, (vendedor_id IS NULL)
ORDER BY percentual_desconto, ativo, vinculo;
SELECT column_default FROM information_schema.columns
WHERE table_schema='public' AND table_name='cupons_desconto' AND column_name='percentual_desconto';
SELECT count(*) AS divergencias_em_outros_campos
FROM public.cupons_desconto atual
FULL JOIN backup_cupons_036.cupons_antes antes USING (id)
WHERE atual.id IS NULL OR antes.id IS NULL OR
      (to_jsonb(atual)-'percentual_desconto') IS DISTINCT FROM (to_jsonb(antes)-'percentual_desconto');
SELECT * FROM backup_cupons_036.metadados;
```

Confirme `fora_de_12 = 0`, padrão SQL 12 e `divergencias_em_outros_campos = 0`; a contagem deve coincidir com o backup. Só então retome a administração de cupons.

## 5. Eventual reversão

Reversão é uma operação separada, sujeita a decisão e janela próprias. Suspenda a administração de cupons e coordene a versão anterior do backend. Antes de executar, compare os IDs atuais com o backup; se há IDs novos ou ausentes, pare e defina tratamento específico. O bloco abaixo aborta nessas situações, se houver triggers habilitadas ou se algum percentual tiver deixado de ser 12. Ele restaura apenas percentuais por ID e o DEFAULT anterior; não toca pagamentos nem preferências. A expressão do DEFAULT é executada como SQL: somente use metadados de backup íntegros e confiáveis, controlados pelo administrador.

```sql
SELECT count(*) AS novos FROM public.cupons_desconto a
LEFT JOIN backup_cupons_036.cupons_antes b USING (id) WHERE b.id IS NULL;
SELECT count(*) AS ausentes FROM backup_cupons_036.cupons_antes b
LEFT JOIN public.cupons_desconto a USING (id) WHERE a.id IS NULL;
SELECT count(*) AS percentuais_que_mudaram FROM public.cupons_desconto
WHERE percentual_desconto IS DISTINCT FROM 12;
SELECT * FROM backup_cupons_036.metadados;
```

```sql
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
LOCK TABLE public.cupons_desconto IN ACCESS EXCLUSIVE MODE;
DO $$
DECLARE padrao text;
BEGIN
    IF (SELECT count(*) FROM backup_cupons_036.metadados) <> 1 THEN
        RAISE EXCEPTION 'Metadados inválidos';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_trigger t WHERE t.tgrelid='public.cupons_desconto'::regclass
               AND NOT t.tgisinternal AND t.tgenabled <> 'D') THEN
        RAISE EXCEPTION 'Trigger de usuário habilitada';
    END IF;
    IF EXISTS (SELECT 1 FROM public.cupons_desconto a
               FULL JOIN backup_cupons_036.cupons_antes b USING (id)
               WHERE a.id IS NULL OR b.id IS NULL OR a.percentual_desconto IS DISTINCT FROM 12) THEN
        RAISE EXCEPTION 'IDs ou percentuais mudaram após a migration; revisão necessária';
    END IF;
    UPDATE public.cupons_desconto a SET percentual_desconto=b.percentual_desconto
    FROM backup_cupons_036.cupons_antes b
    WHERE a.id=b.id AND a.percentual_desconto IS DISTINCT FROM b.percentual_desconto;
    SELECT default_sql_anterior INTO padrao FROM backup_cupons_036.metadados;
    IF padrao IS NULL THEN
        ALTER TABLE public.cupons_desconto ALTER COLUMN percentual_desconto DROP DEFAULT;
    ELSE
        EXECUTE 'ALTER TABLE public.cupons_desconto ALTER COLUMN percentual_desconto SET DEFAULT ' || padrao;
    END IF;
    IF EXISTS (SELECT 1 FROM public.cupons_desconto a
               JOIN backup_cupons_036.cupons_antes b USING (id)
               WHERE a.percentual_desconto IS DISTINCT FROM b.percentual_desconto) THEN
        RAISE EXCEPTION 'Falha na restauração dos percentuais';
    END IF;
END $$;
COMMIT;
```

Depois, confira os percentuais por ID, o DEFAULT e os demais campos; valide o backend coordenado antes de retomar a administração. Não apague o backup durante a investigação ou reversão.
