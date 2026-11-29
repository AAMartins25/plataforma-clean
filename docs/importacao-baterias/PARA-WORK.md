# Especificação técnica — importação individual de bateria, versão 1

## Finalidade e operação

O administrador seleciona **Importar bateria de questões** no gerenciamento das questões da aula de um assunto existente e envia um JSON UTF-8 ou um ZIP. A importação cria uma bateria nova, concluída, contendo exatamente dez questões. A ordem das questões no array é a ordem apresentada na bateria. Não inclua ID, título ou posição: o servidor determina a próxima posição e um título disponível na sequência `Questões I`, `Questões II`, `Questões III` etc. O limite existente é de 20 baterias por aula, inclusive inativas.

O processo é exclusivamente aditivo. Referência e enunciado são gravados juntos no campo de enunciado da questão. As questões e respostas já existentes não são substituídas. A validação do arquivo precede a gravação e a bateria é gravada em uma transação. A interface informa erros e avisos de conversão. Cada nova importação aprovada cria outra bateria: **não há chave de idempotência**. Após falha de comunicação com resultado incerto, confira a lista de baterias antes de tentar novamente.

O exemplo completo e válido de dez questões está em `exemplo.json`. O arquivo `PARA-WORK.md` reúne esta especificação e esse exemplo integral em um único documento copiável.

## Contrato JSON

O arquivo deve ser JSON válido, sem comentários, com codificação UTF-8. Todos os campos são obrigatórios, os nomes são sensíveis a maiúsculas e não são aceitos campos adicionais, IDs ou valores nulos. Não use chaves repetidas. Os textos não podem ficar vazios ou conter apenas espaços; cada texto Markdown ou alternativa aceita até 250.000 caracteres.

Objeto raiz:

| Campo | Tipo | Regra |
| --- | --- | --- |
| `versao` | inteiro | Exatamente `1`. |
| `tipo` | texto | `MULTIPLA` ou `CERTO_ERRADO`. |
| `questoes` | array | Exatamente dez objetos de questão, em ordem. |

Cada objeto de `questoes` contém exatamente:

| Campo | Tipo | Regra |
| --- | --- | --- |
| `referencia_markdown` | texto | Referência identificável da questão; deve manter texto após sanitização. |
| `tipo` | texto | `MULTIPLA_4`, `MULTIPLA_5` ou `CERTO_ERRADO`, compatível com a bateria. |
| `enunciado_markdown` | texto | Enunciado em Markdown. |
| `alternativas` | objeto | Chaves e valores conforme o tipo da questão. |
| `gabarito` | texto | Uma letra maiúscula válida para o tipo da questão. |
| `comentario_markdown` | texto | Comentário da resposta em Markdown. |

Para uma bateria `MULTIPLA`, cada questão pode ser `MULTIPLA_4`, com alternativas exatamente `A`, `B`, `C`, `D`, ou `MULTIPLA_5`, com `A`, `B`, `C`, `D`, `E`. O gabarito deve ser uma dessas letras. Questões de quatro e cinco alternativas podem coexistir na mesma bateria.

Para uma bateria `CERTO_ERRADO`, todas as questões devem ter `tipo` igual a `CERTO_ERRADO`, `alternativas` igual a `{}` e `gabarito` igual a `C` ou `E`. Não misture famílias de múltipla escolha e certo/errado na mesma bateria.

## Markdown e apresentação

Os campos `referencia_markdown`, `enunciado_markdown`, `comentario_markdown` e os valores de `alternativas` usam o conversor e editor da importação de cursos. São aceitos, entre outros recursos, `**negrito**`, `*itálico*`, `<u>sublinhado</u>`, listas, tabelas Markdown e fórmulas. Sublinhado usa apenas `<u>` e `</u>`, sem atributos; HTML arbitrário não é interpretado como formatação. Na ausência de alinhamento explícito preservado pelo editor, os blocos recebem alinhamento justificado. O conteúdo é normalizado e sanitizado; recursos não suportados podem gerar avisos. Use `\n` para quebras de linha dentro de strings JSON e escape barras invertidas das fórmulas conforme a sintaxe JSON. Revise o resultado no painel antes de publicá-lo.

## ZIP e imagens

JSON sem ZIP tem limite de 40 MiB e não aceita imagens. Para imagens, envie um ZIP de até 64 MiB com esta estrutura:

```text
bateria.zip
├── bateria.json
└── imagens/
    ├── figura.png
    └── grafico.webp
```

`bateria.json` segue exatamente o contrato acima e deve ficar na raiz do ZIP. Nos campos Markdown e textos das alternativas, use a sintaxe exata `![Descrição acessível](imagens/figura.png)`. A descrição deve ser não vazia; o caminho diferencia maiúsculas e minúsculas. O nome do arquivo admite letras ASCII, números, `_` e `-`, com extensão `.png`, `.jpg`, `.jpeg` ou `.webp`. Não use URLs, imagens HTML, dados incorporados, referências indiretas, espaços, subpastas, títulos opcionais ou caminhos codificados. Cada referência deve apontar para um arquivo presente e todos os arquivos de imagem devem ser usados; uma imagem pode ser usada mais de uma vez.

São aceitas até 100 imagens no pacote, até 20 imagens por campo, 5 MiB por imagem e 128 MiB descompactados no total. Imagens devem ter até 16 megapixels e 8192 pixels por lado, sem animação; são normalizadas antes do armazenamento. ZIP criptografado, com links, entradas especiais, nomes ambíguos ou taxas excessivas de descompactação é recusado. Em falha com resultado de commit incerto, objetos remotos podem aguardar reconciliação.

## Instruções para produção pelo Work

Produza um JSON integral com dez objetos distintos, gabaritos compatíveis, referências, comentários e textos revisados; não use reticências, comentários JSON ou placeholders no arquivo final. Para uma bateria com figuras, produza também os arquivos reais, referencie-os exatamente e compacte o conteúdo com `bateria.json` na raiz. A validação técnica não comprova correção editorial, autenticidade da referência ou adequação pedagógica: revise tudo antes da importação.

## Exemplo JSON integral

```json
{
  "versao": 1,
  "tipo": "MULTIPLA",
  "questoes": [
    {
      "referencia_markdown": "Banca Exemplo — prova 2026 — questão 1",
      "tipo": "MULTIPLA_4",
      "enunciado_markdown": "Qual é a resposta correta da questão 1?",
      "alternativas": {
        "A": "Primeira alternativa.",
        "B": "Segunda alternativa.",
        "C": "Terceira alternativa.",
        "D": "Quarta alternativa."
      },
      "gabarito": "A",
      "comentario_markdown": "A alternativa **A** é correta."
    },
    {
      "referencia_markdown": "Banca Exemplo — prova 2026 — questão 2",
      "tipo": "MULTIPLA_4",
      "enunciado_markdown": "Qual é a resposta correta da questão 2?",
      "alternativas": {
        "A": "Primeira alternativa.",
        "B": "Segunda alternativa.",
        "C": "Terceira alternativa.",
        "D": "Quarta alternativa."
      },
      "gabarito": "A",
      "comentario_markdown": "A alternativa **A** é correta."
    },
    {
      "referencia_markdown": "Banca Exemplo — prova 2026 — questão 3",
      "tipo": "MULTIPLA_4",
      "enunciado_markdown": "Qual é a resposta correta da questão 3?",
      "alternativas": {
        "A": "Primeira alternativa.",
        "B": "Segunda alternativa.",
        "C": "Terceira alternativa.",
        "D": "Quarta alternativa."
      },
      "gabarito": "A",
      "comentario_markdown": "A alternativa **A** é correta."
    },
    {
      "referencia_markdown": "Banca Exemplo — prova 2026 — questão 4",
      "tipo": "MULTIPLA_4",
      "enunciado_markdown": "Qual é a resposta correta da questão 4?",
      "alternativas": {
        "A": "Primeira alternativa.",
        "B": "Segunda alternativa.",
        "C": "Terceira alternativa.",
        "D": "Quarta alternativa."
      },
      "gabarito": "A",
      "comentario_markdown": "A alternativa **A** é correta."
    },
    {
      "referencia_markdown": "Banca Exemplo — prova 2026 — questão 5",
      "tipo": "MULTIPLA_4",
      "enunciado_markdown": "Qual é a resposta correta da questão 5?",
      "alternativas": {
        "A": "Primeira alternativa.",
        "B": "Segunda alternativa.",
        "C": "Terceira alternativa.",
        "D": "Quarta alternativa."
      },
      "gabarito": "A",
      "comentario_markdown": "A alternativa **A** é correta."
    },
    {
      "referencia_markdown": "Banca Exemplo — prova 2026 — questão 6",
      "tipo": "MULTIPLA_4",
      "enunciado_markdown": "Qual é a resposta correta da questão 6?",
      "alternativas": {
        "A": "Primeira alternativa.",
        "B": "Segunda alternativa.",
        "C": "Terceira alternativa.",
        "D": "Quarta alternativa."
      },
      "gabarito": "A",
      "comentario_markdown": "A alternativa **A** é correta."
    },
    {
      "referencia_markdown": "Banca Exemplo — prova 2026 — questão 7",
      "tipo": "MULTIPLA_4",
      "enunciado_markdown": "Qual é a resposta correta da questão 7?",
      "alternativas": {
        "A": "Primeira alternativa.",
        "B": "Segunda alternativa.",
        "C": "Terceira alternativa.",
        "D": "Quarta alternativa."
      },
      "gabarito": "A",
      "comentario_markdown": "A alternativa **A** é correta."
    },
    {
      "referencia_markdown": "Banca Exemplo — prova 2026 — questão 8",
      "tipo": "MULTIPLA_4",
      "enunciado_markdown": "Qual é a resposta correta da questão 8?",
      "alternativas": {
        "A": "Primeira alternativa.",
        "B": "Segunda alternativa.",
        "C": "Terceira alternativa.",
        "D": "Quarta alternativa."
      },
      "gabarito": "A",
      "comentario_markdown": "A alternativa **A** é correta."
    },
    {
      "referencia_markdown": "Banca Exemplo — prova 2026 — questão 9",
      "tipo": "MULTIPLA_4",
      "enunciado_markdown": "Qual é a resposta correta da questão 9?",
      "alternativas": {
        "A": "Primeira alternativa.",
        "B": "Segunda alternativa.",
        "C": "Terceira alternativa.",
        "D": "Quarta alternativa."
      },
      "gabarito": "A",
      "comentario_markdown": "A alternativa **A** é correta."
    },
    {
      "referencia_markdown": "Banca Exemplo — prova 2026 — questão 10",
      "tipo": "MULTIPLA_4",
      "enunciado_markdown": "Qual é a resposta correta da questão 10?",
      "alternativas": {
        "A": "Primeira alternativa.",
        "B": "Segunda alternativa.",
        "C": "Terceira alternativa.",
        "D": "Quarta alternativa."
      },
      "gabarito": "A",
      "comentario_markdown": "A alternativa **A** é correta."
    }
  ]
}
```
