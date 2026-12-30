<!-- fuente: docs/adr/0006-hospedaje.md bf8b0d882859 -->
# ADR 0006: Hospedagem própria com Docker Compose, sem depender de um provedor

[Español](../../adr/0006-hospedaje.md) · [English](../../en/adr/0006-hospedaje.md) · [简体中文](../../zh-CN/adr/0006-hospedaje.md) · [日本語](../../ja/adr/0006-hospedaje.md) · **Português** · [Deutsch](../../de/adr/0006-hospedaje.md)

Data: 2026-12-19 · Status: aceita

## Contexto
Quem instala pode ser uma loja com um notebook velho, um shopping
com um servidor local ou um operador logístico (3PL) com uma nuvem. O sistema guarda o estoque
de uma empresa: perdê-lo ou ficar preso a um provedor é um risco de negócio.
Além disso, um WMS tem trabalho contínuo (selar a auditoria, publicar eventos, ler
a pasta EDI), então não cabe em planos que colocam o processo para dormir quando não há visitas.

## Decisão
- Forma de instalação de referência: **Docker Compose** com dois serviços
  (`db` Postgres 16 e `app` com API + web + worker) e um perfil opcional
  `backup` com `pg_dump` diário. É o que o CI testa do zero
  (`scripts/probar-instalacion.sh`).
- A imagem roda como usuário sem privilégios e tem `HEALTHCHECK` em
  `/api/health`.
- Funciona igual em um servidor próprio, em uma máquina virtual de qualquer nuvem
  ou com um Postgres gerenciado (com `DATABASE_URL` e `MIGRATION_DATABASE_URL`).
- Não são usados serviços proprietários de uma nuvem (filas, armazenamento de
  objetos, funções). O Postgres é a única dependência.
- O README documenta opções de plano gratuito e de baixo custo com seus
  limites reais e a data da consulta; a decisão de onde hospedar é de
  quem opera.

## Consequências
- Mover o sistema de uma hospedagem para outra é `pg_dump` e `pg_restore`.
- Quem instala é responsável pelo HTTPS (proxy), pelos backups fora do servidor
  e pelas atualizações (ver docs/OPERACION.md).
- Os planos gratuitos que colocam o processo para dormir ou apagam o banco após 30 dias
  não servem para produção; isso é dito explicitamente no README.
