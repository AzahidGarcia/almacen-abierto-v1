<!-- fuente: SECURITY.md 50efaf0fcedb -->
# Política de segurança

[Español](SECURITY.md) · [English](SECURITY.en.md) · [简体中文](SECURITY.zh-CN.md) · [日本語](SECURITY.ja.md) · **Português** · [Deutsch](SECURITY.de.md)

## Reportar uma vulnerabilidade

Não abra uma issue pública. Escreva para a pessoa que mantém o projeto por um
canal privado (aba Security do GitHub → "Report a vulnerability") com:

- o que você encontrou e em qual versão,
- os passos para reproduzir,
- o impacto que você acredita que tenha.

Respondemos em no máximo 5 dias úteis e combinamos com você uma data de
publicação assim que houver correção.

## O que o projeto garante

- O aplicativo não consegue apagar dados operacionais: o role que ele usa no banco de dados não
  tem `DELETE` nem `TRUNCATE`, e além disso cada tabela tem triggers que impedem isso.
- Toda escrita passa pelo barramento de comandos, que verifica permissão e alcance.
- As ações destrutivas ou em massa exigem a aprovação de uma segunda pessoa.
- A auditoria é encadeada com SHA-256 e pode ser verificada a qualquer momento.
- Nenhum segredo fica no repositório; o CI procura segredos em cada envio.

O modelo de ameaças completo e o guia de hardening estão em
[docs/seguridad.md](docs/pt-BR/seguridad.md).
