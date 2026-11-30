# Cupons: desconto de 10%

A migração é manual. Não executá-la automaticamente no deploy. Atualiza somente o percentual de todos os cupons e define o padrão SQL para 10%; não altera outros campos, pagamentos ou preferências existentes. A aplicação também define 10% na geração e no modelo.

Antes de aplicar, em produção, confirme o destino e as permissões, faça backup verificável dos IDs e percentuais anteriores (e do padrão SQL anterior) e identifique preferências pendentes. Em uma janela breve, pause geração de cupons e abertura de checkouts, aguarde operações em andamento, instale o backend novo e execute `034_cupons_desconto_10.sql` em uma única sessão com parada em erros. Confira que não há percentual diferente de 10 e que códigos, vínculos e status foram preservados; então retome a operação. Páginas de checkout abertas antes da janela devem ser recarregadas para evitar prévia antiga. Preferências já criadas mantêm seus valores e não são canceladas.

Para reverter, coordene nova pausa e restaure, por ID, os percentuais e o padrão SQL registrados antes da migração, considerando cupons criados depois; reverta também o backend. Não altere pagamentos ou preferências.
