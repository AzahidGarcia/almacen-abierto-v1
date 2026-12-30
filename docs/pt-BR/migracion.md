<!-- fuente: docs/migracion.md 8905f3850217 -->
# Guia de migração

[Español](../migracion.md) · [English](../en/migracion.md) · [简体中文](../zh-CN/migracion.md) · [日本語](../ja/migracion.md) · **Português** · [Deutsch](../de/migracion.md)

## Ordem de carga

A tela Migração (ou `view.import_plan`) mostra a ordem e as colunas:
armazéns → depositantes → fornecedores/clientes/transportadoras → classes de
item → zonas → endereços → itens → regras de ressuprimento → estoque
inicial → ASN → pedidos. Carregar em outra ordem falha com uma mensagem clara
(por exemplo "não existe o endereço").

## Modelos

Baixe o modelo Excel ou CSV de cada passo. Eles saem do mesmo esquema que
valida os comandos, então não podem ficar defasados. Regras:

- As colunas com `*` no formulário são obrigatórias.
- Listas simples (por exemplo, vários códigos de barras) vão separadas com `|`.
- Objetos vão como `shipTo.city`, `shipTo.name`…
- Pedidos e ASN: uma linha da planilha por linha do documento (`lines.sku`, `lines.qty`); as linhas com
  o mesmo cabeçalho são juntadas em um único pedido.
- Datas `AAAA-MM-DD` (as datas do Excel são convertidas sozinhas).
- Máximo de 20 000 linhas por arquivo.

## Validar, aplicar e reverter

1. Envie o arquivo: ele é lido e é mostrada uma prévia. Colunas
   desconhecidas são recusadas (assim um erro de cabeçalho não passa despercebido).
2. **Criar lote e validar**: cada linha roda em simulação; nada é salvo. Você verá
   quais linhas falham e por quê, com o número delas.
3. **Aplicar**: roda cada linha como o seu comando normal, com a sua chave de
   idempotência (tentar de novo não duplica). O estoque inicial é aprovado por outra
   pessoa.
4. **Reverter** (com aprovação): o estoque volta com movimentos
   inversos, itens e endereços são arquivados e pedidos e ASN são cancelados.
   Nada é apagado e tudo fica na auditoria.

Por API: `POST /api/import/parse` `{ command, fileName, contentBase64 }` →
`import.create` → `import.apply` → `import.revert`.
