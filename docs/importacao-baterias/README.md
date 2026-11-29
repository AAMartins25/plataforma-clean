# Importação individual de bateria — versão 1

No gerenciamento das questões da aula do assunto, selecione **Importar bateria de questões** e escolha um arquivo UTF-8 JSON ou ZIP. O arquivo completo de exemplo está em [exemplo.json](exemplo.json). A importação acrescenta uma bateria concluída com dez questões; o título e a ordem são definidos pelo servidor. Referência e enunciado são gravados juntos no enunciado existente da plataforma.

O objeto JSON contém apenas `versao` (inteiro 1), `tipo` (`MULTIPLA` ou `CERTO_ERRADO`) e `questoes` (lista de exatamente 10 objetos). Cada questão tem `referencia_markdown`, `tipo`, `enunciado_markdown`, `alternativas`, `gabarito` e `comentario_markdown`, todos obrigatórios. Textos usam a mesma sintaxe Markdown da importação de cursos, incluindo tabelas, fórmulas e alinhamento. Não informe títulos, IDs ou posições.

Para `MULTIPLA`, cada questão tem tipo `MULTIPLA_4` e alternativas A–D ou `MULTIPLA_5` e alternativas A–E, e gabarito igual a uma das letras. Os dois tamanhos podem coexistir na mesma bateria. Para `CERTO_ERRADO`, todas as questões têm tipo `CERTO_ERRADO`, alternativas `{}` e gabarito `C` ou `E`. As duas famílias não podem ser misturadas. Não são aceitos campos extras. Cada texto tem limite de 250.000 caracteres. O limite existente é de 20 baterias por aula.

Para imagens, envie um ZIP de até 64 MiB contendo `bateria.json` na raiz e imagens PNG, JPEG ou WebP em `imagens/`. No Markdown, use `![descrição](imagens/arquivo.png)`, com descrição não vazia e nome composto de letras, números, `_` ou `-`. Todas as imagens do pacote devem ser referenciadas. O JSON sem ZIP tem limite de 40 MiB e não aceita imagens. Os mesmos limites de quantidade, dimensão, validação e descompactação da importação de cursos se aplicam.
