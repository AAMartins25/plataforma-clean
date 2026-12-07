# Unicidade dos nomes de cursos ativos

A migration SQL deve ser executada manualmente no PostgreSQL antes do deploy do backend e do frontend correspondentes. Ela valida o índice global identificado na investigação de produção, verifica novamente os nomes normalizados ativos sob bloqueio e substitui esse índice em uma transação. Nenhum curso ou vínculo é modificado. Pode bloquear escritas em `cursos` durante sua execução; planejar uma janela compatível com o tamanho da tabela.

A chave é `lower(btrim(nome))`, conforme o PostgreSQL e a collation do banco, somente onde `ativo IS TRUE`. Antes da operação, conferir o índice e as duplicidades em produção. Se a validação falhar, investigar sem alterar dados automaticamente. Reaplicação não é automática: o índice antigo deixa de existir após o sucesso.

Publicar o backend e o frontend da mesma versão após a migration. Até o deploy, o backend antigo continua recusando nomes inativos. A repetição idempotente retorna o curso anterior; se ele estiver inativo, o frontend informa isso e permite preparar uma operação independente com chave nova após confirmação. Uma falha da nova operação mantém sua chave para repetição segura.

## Rollback

A alternativa menos intrusiva, se viável após análise do incidente, é manter a migration e corrigir o código à frente. O código anterior não reconhece o resultado `curso_inativo` e sua regra de nomes é mais restritiva; reverter apenas o código não restaura o comportamento anterior por completo.

Para restaurar o índice global, interromper escritas de cursos/importações, verificar duplicatas exatas de `nome` em **todos** os estados e preservar os registros. Se houver duplicatas, a restauração do índice global é impossível sem uma decisão explícita para cada caso: não remover nem alterar dados automaticamente. Uma vez resolvido isso com autorização específica, recriar `ux_cursos_nome` como único e remover o índice parcial dentro da mesma transação, sob bloqueio; validar também o comportamento da versão de aplicação escolhida. Não remover a proteção parcial enquanto o índice global não estiver criado. Mesmo com o índice global, o backend anterior não garante a unicidade normalizada de ativos em todos os fluxos; avaliar essa limitação antes de liberar escritas.
