<!-- fuente: docs/infraestructura.md be94be6cbc86 -->
# Infraestrutura e orçamento: três níveis para o mesmo sistema

[Español](../infraestructura.md) · [English](../en/infraestructura.md) · [简体中文](../zh-CN/infraestructura.md) · [日本語](../ja/infraestructura.md) · **Português** · [Deutsch](../de/infraestructura.md)

## Em uma tela

- **O que é:** orçamento de infraestrutura para rodar o almacen-abierto em três níveis (baixo, médio e alto): servidor, rede, equipamentos do galpão, backups, monitoramento, segurança e suporte, com custo inicial e mensal.
- **O essencial:** o sistema não cobra licença; entre os níveis mudam o tamanho, a disponibilidade e o suporte, não o aplicativo. Cada nível começa pela opção mais barata que funciona.
- **Vá direto para:** [3. Os três níveis](#3-os-três-níveis-em-uma-tabela) · [7. Custo inicial e mensal](#7-custo-inicial-e-mensal-por-nível) · [8. Como economizar](#8-como-economizar) · [9. O que não foi testado](#9-o-que-não-foi-testado-com-honestidade)

O almacen-abierto não cobra licença (Apache-2.0). O que custa é **o que está
em volta dele**: o servidor onde roda, a rede do armazém, os coletores e as
impressoras, os backups, as pessoas que o instalam e o atendem. Este documento
monta esse orçamento em três níveis (baixo, médio e alto), diz o que cada um
inclui e por que custa diferente se o aplicativo é exatamente o mesmo.

O foco é **manter os custos baixos**: cada nível começa pela opção mais
barata que funciona e diz quando vale a pena pagar mais. No final há uma
seção sobre [como economizar](#8-como-economizar).

> **Como ler os valores.** Todos são **estimados**. Cada preço traz a sua fonte
> pública (página oficial de preços do provedor ou uma loja) e foi consultado
> em **23 de dezembro de 2026**; a tabela de fontes está na
> [seção 10](#10-fontes-e-data-da-consulta). Os preços mudam: confira-os
> antes de comprar. Onde não há uma fonte pública confiável (horas de
> consultoria, cabeamento, uma segunda internet), o valor diz **suposição** e é
> uma faixa para planejar, não uma cotação. Os preços de lojas dos Estados
> Unidos não incluem frete, importação nem o IVA do México (o imposto sobre o consumo, 16 %).
>
> **Conversão.** 1 USD ≈ 20 MXN (taxa de câmbio FIX do Banxico, o banco central mexicano: 19,96 pesos por
> dólar em 22 de dezembro de 2026) e 1 EUR ≈ 21,36 MXN ≈ 1,07 USD (Banxico,
> mesma data). Os pesos são arredondados.

Conteúdo:

1. [Por que custa diferente se é o mesmo aplicativo](#1-por-que-custa-diferente-se-é-o-mesmo-aplicativo)
2. [De onde vêm os tamanhos (o que foi medido)](#2-de-onde-vêm-os-tamanhos-o-que-foi-medido)
3. [Os três níveis em uma tabela](#3-os-três-níveis-em-uma-tabela)
4. [Nível baixo: loja ou armazém pequeno](#4-nível-baixo-loja-ou-armazém-pequeno)
5. [Nível médio: CD de um a três armazéns](#5-nível-médio-cd-de-um-a-três-armazéns)
6. [Nível alto: vários CDs, 24/7, auditorias](#6-nível-alto-vários-cds-247-auditorias)
7. [Custo inicial e mensal por nível](#7-custo-inicial-e-mensal-por-nível)
8. [Como economizar](#8-como-economizar)
9. [O que não foi testado (com honestidade)](#9-o-que-não-foi-testado-com-honestidade)
10. [Fontes e data da consulta](#10-fontes-e-data-da-consulta)

---

## 1. Por que custa diferente se é o mesmo aplicativo

O código, as telas e as regras são iguais em uma loja de esquina e
em um CD de três turnos. O que muda é **quanto custa ele cair** e
**quantas pessoas e equipamentos há em volta**:

| O que muda | Baixo | Médio | Alto | Por que o custo sobe |
|---|---|---|---|---|
| **Disponibilidade** | Um servidor. Se falhar, é restaurado a partir do backup (horas) | Um servidor forte mais uma cópia em espera ou recuperação até o minuto (PITR) | Dois ou mais servidores de app e um banco com réplica em outra zona; failover em minutos | Cada cópia a quente é outra máquina paga, e alguém que a vigie |
| **Volume** | Dezenas a centenas de pedidos por dia | Milhares de linhas por dia, dezenas de operadores ao mesmo tempo | Dezenas de milhares de linhas, cem ou mais operadores | Com 50 operadores ao mesmo tempo a CPU manda ([seção 2](#2-de-onde-vêm-os-tamanhos-o-que-foi-medido)): é preciso separar app e banco |
| **Horário** | Um turno; dá para parar para fazer backup ou atualizar | Dois turnos; janelas de mudança à noite | 24/7; não há hora "morta" | Sem janela livre é preciso atualizar sem parar e ter plantões |
| **Auditorias e conformidade** | As do próprio dono | Clientes 3PL que pedem evidências | Farmácia (COFEPRIS, a agência sanitária mexicana), alimentos, alfândega, auditores externos | Retenção longa de backups, arquivo histórico, segregação de funções, relatórios |
| **Quantidade de equipamentos** | 2 a 8 celulares, 1 impressora | 15 a 50 coletores, várias impressoras e balanças | 60 a 200 coletores, RFID, esteiras, robôs | Os equipamentos do galpão são, de longe, a linha mais cara |
| **Suporte** | Alguém da empresa com os manuais | Banco de horas com um técnico | Plantão com tempo de resposta garantido | Um tempo de resposta de 1 hora às 3 da manhã se paga |
| **Ambientes** | Produção e, quando muito, testes na mesma máquina | Produção e testes separados | Produção, testes, desenvolvimento e arquivo histórico (ver [ambientes](manuales/ambientes.md)) | Cada ambiente é uma instalação completa com o seu servidor e o seu banco |

```mermaid
flowchart LR
    A(["Mesmo aplicativo:<br/>mesmo código e mesmas regras"]) --> B["Baixo<br/>1 servidor, backup externo"]
    A --> C["Médio<br/>app e banco separados,<br/>PITR, testes à parte"]
    A --> D["Alto<br/>alta disponibilidade,<br/>4 ambientes, plantões 24/7"]
    B --> E(["Paga-se por:<br/>disponibilidade, volume,<br/>horário, equipamentos e suporte"])
    C --> E
    D --> E
```

## 2. De onde vêm os tamanhos (o que foi medido)

Os tamanhos de servidor de cada nível vêm dos testes de desempenho do
próprio projeto, não de uma tabela genérica. Todos foram rodados em **uma única
máquina de desenvolvimento**: 4 CPU (Intel Xeon a 2,1 GHz), 15 a 16 GB de RAM,
Linux, Postgres 16 na mesma máquina que o app, compartilhada com outros
processos (detalhes no [manual técnico, 15.1](manuales/tecnico/estandar.md#151-desempenho-velocidade-do-coletor-rf)
e em [escalas, seção 6](procesos/escalas.md#6-resultados-reais-nesta-máquina)).

| Cenário medido | Resultado nessa máquina | O que nos diz sobre o tamanho |
|---|---|---|
| Loja: 4.000 itens, 1.000 frentes, um dia com duas pessoas | 1.266 comandos em 7 s; p95 dos comandos 28 ms | Uma loja usa uma fração mínima de 4 CPU: 2 vCPU e 4 GB sobram |
| Shopping: 50 lojistas, 102 usuários, 20 ao mesmo tempo | 1.950 comandos em 3,7 s; p95 85 ms; 0 linhas cruzadas entre lojistas | 20 usuários ao mesmo tempo cabem com folga em uma máquina de 4 CPU |
| CD: 50.000 itens, 20.000 endereços | Onda de 1.000 pedidos e 5.000 linhas planejada em 29,5 s; 50 operadores separam 317 tarefas por segundo, mediana 144 ms, p95 233 ms | Com 50 ao mesmo tempo a máquina de 4 CPU chega ao limite |
| Coletor RF, 14 comandos com 50 operadores ao mesmo tempo | Ociosos, todos ≤ 21 ms de mediana; com 50 ao mesmo tempo o Node chega a um núcleo inteiro e separar fica em 124 ms (orçamento de 100 ms) | Para 50 ou mais operadores: banco em outra máquina ou duas instâncias do app |

Como isso se traduz:

- **Baixo (até uns 10 usuários ao mesmo tempo):** 2 vCPU e 4 GB com app e banco
  juntos. É uma extrapolação para baixo do que foi medido; não foi medido em
  uma máquina de 2 vCPU. Antes de operar, rode
  `pnpm bench -- --escenario tienda` no seu servidor.
- **Médio (20 a 60 ao mesmo tempo):** o banco na sua própria máquina (4 vCPU,
  16 GB ou mais) e o app em outra (2 a 4 vCPU), ou um servidor dedicado de 8
  núcleos que dê ao Postgres e a duas instâncias do app a sua própria CPU. O
  app já está pronto para várias instâncias: as migrações têm trava e
  o worker pega trabalhos com `FOR UPDATE SKIP LOCKED`, então dois workers não
  colidem. Isso está no código, mas **duas instâncias ao mesmo tempo ainda não
  foram medidas**.
- **Alto (cem ou mais ao mesmo tempo, vários armazéns):** duas ou mais instâncias do
  app atrás do proxy, Postgres com réplica e uma máquina por ambiente.
  Nada deste nível foi medido: é uma recomendação de arquitetura que
  precisa ser validada com `pnpm bench -- --escenario almacen` sobre o equipamento real.

As idas e voltas ao banco importam quando o banco está em outra máquina:
cada uma custa o que a rede demorar (0,5 a 2 ms em rede local). Por isso app e
banco devem estar **no mesmo data center ou na mesma rede local**, nunca
um no local e o outro na nuvem.

## 3. Os três níveis em uma tabela

| | Baixo | Médio | Alto |
|---|---|---|---|
| **Exemplo** | Loja, loja de autopeças, farmácia de bairro, armazém de um único galpão | CD regional, 3PL pequeno, shopping | Rede de CDs, 3PL com muitos clientes, farmácia ou alimentos com auditoria |
| **Armazéns** | 1 | 1 a 3 | 3 ou mais |
| **Usuários** | 3 a 15 (até uns 10 ao mesmo tempo) | 20 a 80 (20 a 60 ao mesmo tempo) | 100 ou mais |
| **Coletores ou celulares** | 2 a 8 | 15 a 50 | 60 a 200 |
| **Pedidos ou linhas por dia** | Até uns 500 pedidos (umas 2.000 linhas) | 1.000 a 5.000 pedidos (5.000 a 20.000 linhas) | Mais de 5.000 pedidos (mais de 20.000 linhas) |
| **Horário** | 1 turno | 2 turnos | 24/7 |
| **Servidor** | Um, na nuvem ou no local | App e banco separados, ou um dedicado forte | Várias máquinas, réplica, outra zona |
| **Ambientes** | Produção (testes opcional) | Produção e testes | Produção, testes, desenvolvimento e arquivo |
| **Suporte** | Interno, com os manuais | Banco de horas | Plantão com tempo de resposta |

As faixas de pedidos são um guia para se situar, não um limite do sistema: o
que decide o nível é quantas pessoas operam **ao mesmo tempo** e quanto custa
uma hora sem sistema.

## 4. Nível baixo: loja ou armazém pequeno

```mermaid
flowchart LR
    subgraph Piso["Armazém ou loja"]
      C1["Celulares com o PWA<br/>(câmera ou leitor)"]
      P1["Impressora de etiquetas"]
      AP["1 a 2 pontos de acesso Wi-Fi"]
      R["Roteador com firewall<br/>e nobreak"]
    end
    subgraph Nube["Nuvem (ou um PC no local)"]
      S["1 servidor: app + Postgres<br/>Docker Compose"]
    end
    B[("Backup criptografado<br/>com Object Lock<br/>em outro provedor")]
    C1 --- AP --- R -->|HTTPS| S
    P1 --- AP
    S -->|diário + PITR| B
```

**Servidor.** O mais barato que funciona:

| Opção | O que é | Custo estimado | Quando escolher |
|---|---|---|---|
| Nuvem de plano gratuito | Oracle Cloud Always Free (2 OCPU, 12 GB), ver o [README](../../README.pt-BR.md#onde-hospedar-e-quanto-custa) | 0 USD por mês | Para começar ou para uma loja; a instância pode ser recuperada pelo provedor se for pouco usada, então o backup externo é obrigatório |
| Nuvem econômica | Hetzner Cloud CX23 (2 vCPU, 4 GB, 40 GB) | 5,99 EUR por mês sem IVA (uns 6,40 USD, 128 MXN), se houver disponibilidade | A paga mais barata |
| Nuvem econômica com backup do disco | DigitalOcean Basic 4 GiB / 2 vCPU | 24 USD por mês + 20 % de backup semanal = 28,80 USD (uns 576 MXN) | Se você quer um provedor com painel simples e backups do disco incluídos |
| No local | Um PC ou mini PC que você já tenha, com 4 GB ou mais e disco SSD | 0 USD se já existe | Se a internet do local for ruim; precisa de nobreak e backup externo |

- **Banco de dados:** Postgres 16 no mesmo servidor (é o que traz o
  `docker-compose.yml`). Sem réplicas.
- **Rede:** um ou dois pontos de acesso de escritório bastam para uma loja ou um
  galpão pequeno sem racks altos. Referência: Ubiquiti U7 Pro a 4.680 MXN cada um
  (loja oficial no México), um gateway com firewall Cloud Gateway Ultra a
  2.588 MXN e um switch de 8 portas com PoE a 109 USD (uns 2.180 MXN).
  Cabeamento: **suposição** de 100 a 300 USD (2.000 a 6.000 MXN) para poucos
  pontos. **Internet de reserva:** uma segunda linha de outro provedor ou um
  modem celular; **suposição** de 300 a 700 MXN por mês (consulte as tarifas
  vigentes no registro público do IFT, o regulador mexicano de telecomunicações, [tarifas.ift.org.mx](https://tarifas.ift.org.mx)).
  Com a nuvem, sem internet não se opera online; o PWA continua registrando sem
  rede e sincroniza quando ela volta ([manual técnico, 13.3](manuales/tecnico/estandar.md#133-fila-sem-rede)).
- **Equipamentos do galpão:** celulares Android comuns com o PWA e a câmera como
  leitor, ou um celular robusto (rugged) como o Samsung Galaxy XCover7 Pro (599,99 USD,
  loja oficial dos Estados Unidos). Uma impressora de etiquetas: Zebra ZD420
  recondicionada com um ano de garantia a 311,99 USD, ou uma ZD421 nova a
  789,96 USD. Balança só se você pesa ao receber ou ao embalar.
- **Backups:** o perfil `backup` diário mais o backup externo criptografado com
  Object Lock ([OPERACION.md, 1.4](OPERACION.md#14-backup-externo-criptografado-e-impossível-de-apagar-recomendado))
  e, se puder, PITR ([OPERACION.md, 2.2](OPERACION.md#22-recuperar-a-um-ponto-no-tempo-pitr)).
  No Backblaze B2 custa 6,95 USD por TB por mês: um banco pequeno com os seus
  segmentos de WAL cabe em menos de 100 GB, ou seja, **menos de 1 USD por mês**.
- **Monitoramento e logs:** `GET /api/health` vigiado por um monitor gratuito que
  você mesmo instale (por exemplo, Uptime Kuma) ou pelo plano gratuito do Grafana Cloud
  (10.000 séries de métricas, 50 GB de logs e 50 GB de traces por mês, 14 dias
  de retenção). Os logs do app vão para a saída padrão
  ([OPERACION.md, 3.4](OPERACION.md#34-logs)).
- **Segurança:** HTTPS com Caddy e Let's Encrypt (grátis), o firewall do
  gateway, MFA com um app autenticador (já obrigatório para `admin`,
  ver [seguridad.md](seguridad.md)). Opcional: uma chave física para quem
  administra (YubiKey 5 NFC, 68,78 USD).
- **Energia:** um nobreak interativo para o roteador, o ponto de
  acesso e, se estiver no local, o servidor: APC Back-UPS Pro 1000 VA a 257 USD.
  Dá alguns minutos para desligar em ordem, não para operar por horas.
- **Domínio e e-mail:** um domínio custa o que o registro cobra (a Cloudflare
  o vende a preço de atacado); **estimado** de 10 a 15 USD por ano para um
  `.com`. Hoje o sistema **não envia e-mails**; um serviço de e-mail
  transacional só é necessário para os alertas do monitoramento (Amazon SES:
  0,10 USD por mil e-mails, sem mínimo).
- **Capturas e fotos:** as capturas de tela dos manuais ficam no branch
  `capturas` do GitHub, sem custo. O sistema guarda referências (número do
  termo, da foto ou do certificado), não arquivos, então não é preciso
  armazenamento extra para fotos.
- **Implantação:** com os manuais, alguém da empresa consegue
  instalá-lo e configurá-lo em dias ([manual de administração](manuales/administracion/estandar.md)).
  Se for contratada: **suposição** de 20 a 60 horas a 25 a 80 USD a hora
  (500 a 4.800 USD), incluindo um dia de capacitação.

## 5. Nível médio: CD de um a três armazéns

```mermaid
flowchart LR
    subgraph Piso["CD"]
      G["Coletores ou celulares<br/>robustos"]
      I["Impressoras, balanças,<br/>RFID opcional"]
      W["Wi-Fi com vários pontos<br/>de acesso (site survey)"]
      GW["Gateway de equipamentos<br/>apps/gateway"]
    end
    subgraph Prod["Produção"]
      APP["App (1 ou 2 instâncias)"]
      DB[("Postgres na sua própria<br/>máquina, PITR")]
    end
    T["Testes: servidor pequeno à parte"]
    B[("Backup externo imutável")]
    G --- W --> APP
    I --- GW --> APP
    APP --- DB
    DB -->|WAL a cada 5 min + base diária| B
    Prod -.->|cópia anonimizada| T
```

**Servidor.** O banco sai da máquina do app (é o que a medição
com 50 operadores pediu). Três formas, do menor ao maior custo mensal:

| Opção | O que é | Custo estimado por mês | Comentário |
|---|---|---|---|
| Um dedicado forte | Hetzner AX42: 8 núcleos, 64 GB ECC, 2 × 512 GB NVMe | 99 EUR sem IVA (uns 106 USD, 2.115 MXN) + 49 EUR de setup | O Postgres e duas instâncias do app têm CPU de sobra; o disco vai em espelho. Data centers na Europa: meça a latência a partir do seu armazém |
| Duas máquinas na nuvem | Hetzner Cloud CCX23 (4 vCPU dedicadas, 16 GB) para o banco + CCX13 (2 vCPU, 8 GB) para o app, em Ashburn, EUA | 87,99 + 43,99 = 131,98 EUR (uns 141 USD, 2.820 MXN) | CPU dedicada, mais perto do México |
| Duas máquinas na nuvem, provedor com backups de disco | DigitalOcean General Purpose 16 GiB / 4 vCPU (banco, 126 USD) + Basic 8 GiB / 4 vCPU (app, 48 USD), + 20 % de backup semanal | uns 209 USD (4.180 MXN) | Painel simples; alternativa: o Postgres gerenciado deles (com nó em espera) |
| No local | Servidor torre Dell PowerEdge T160 (a partir de 3.499 USD; Xeon E-2436 de 6 núcleos, 16 GB ECC; aumente a RAM) | 0 de aluguel; compra única | Opera mesmo se a internet cair; precisa de nobreak, climatização e backup externo. Manutenção própria |

- **Banco de dados:** Postgres 16 com PITR (`docker-compose.pitr.yml`). Réplica
  em espera opcional: com PITR se recupera até o minuto exato em uma máquina
  nova, o que para dois turnos costuma bastar. Se uma hora sem sistema custa mais
  do que uma segunda máquina por mês, coloque a réplica.
- **Testes:** um servidor pequeno à parte (por exemplo, DigitalOcean Basic
  4 GiB a 24 USD) com uma cópia anonimizada da produção
  ([ambientes, 14](manuales/ambientes.md#14-copiar-produção-para-testes-anonimizada)).
- **Rede:** aqui a rede decide se o coletor responde rápido. Com racks altos,
  câmaras frias ou galpões de chapa metálica, **peça um site survey** antes de
  comprar: o número de pontos de acesso é decidido pela medição, não por um
  catálogo. Referência para planejar: 4 a 10 pontos de acesso (U7 Pro,
  4.680 MXN cada um: 18.720 a 46.800 MXN, uns 936 a 2.340 USD), um ou dois
  switches com PoE e um gateway com firewall. Cabeamento e eletrocalhas:
  **suposição** de 1.000 a 3.000 USD. Pontos de acesso para área externa ou para
  câmaras frias custam mais; cote-os com o site survey. Internet: duas linhas de
  provedores diferentes (**suposição** de 600 a 1.600 MXN por mês pelas duas).
- **Equipamentos do galpão:**
  - Coletor: Zebra TC22 (Android, leitor 2D integrado, IP68) a 1.529,24 USD
    sem contrato de serviço (o de 3 anos custa de 372 a 647 USD a mais).
  - Alternativa mais barata: celular robusto (XCover7 Pro, 599,99 USD) com
    a câmera como leitor ou com um leitor Bluetooth em modo teclado.
  - Impressoras: 3 a 6 Zebra ZD421 (789,96 USD) ou recondicionadas (311,99 USD).
  - Balanças: Ohaus Defender 3000 de bancada com RS-232 a 1.099 USD, conectada
    pelo gateway de equipamentos ([conectar um equipamento](manuales/equipos/conectar-un-equipo.md)).
  - RFID, se for o caso: leitor fixo Zebra FX9600 de 4 portas a 1.479,97 USD por
    portal, mais antenas e cabos.
- **Energia:** APC Smart-UPS 1500 VA (onda senoidal, placa de rede opcional)
  a 732,99 USD para o rack de rede e, se estiver no local, o servidor.
- **Backups:** externo com Object Lock e PITR. De 500 GB a 1 TB no B2:
  3,50 a 6,95 USD por mês. Verificação mensal do backup
  ([OPERACION.md, 2.3](OPERACION.md#23-verificar-o-backup-externo-todo-mês)).
- **Monitoramento e logs:** o mesmo do nível baixo, ou Grafana Cloud Pro a partir de
  19 USD por mês mais uso, se você quiser mais retenção.
- **Segurança:** MFA para supervisão e administração, chaves físicas para
  quem administra (5 × 68,78 USD), firewall do gateway, chaves de API por
  integração com rotação ([OPERACION.md, 5](OPERACION.md#5-chaves-senhas-e-segredos)).
- **Implantação:** **suposição** de 120 a 300 horas a 25 a 80 USD
  (3.000 a 24.000 USD): levantamento de processos, carga de endereços e
  itens com a [migração](migracion.md), regras, integração com o ERP,
  testes no ambiente de testes e capacitação por turno (2 a 5 dias).
- **Suporte:** banco de 10 a 20 horas por mês (**suposição** de 250 a 1.600 USD).

## 6. Nível alto: vários CDs, 24/7, auditorias

```mermaid
flowchart TB
    subgraph ZA["Zona A"]
      LB["Proxy com HTTPS"]
      A1["App 1"]
      A2["App 2"]
      P[("Postgres primário")]
    end
    subgraph ZB["Zona B"]
      S[("Postgres em espera")]
      A3["App de reserva"]
    end
    subgraph Otros["Ambientes à parte"]
      T["Testes"]
      D["Desenvolvimento"]
      H["Arquivo histórico<br/>(só consulta)"]
    end
    B[("Backup externo imutável<br/>em outra região e provedor")]
    LB --> A1 & A2
    A1 & A2 --- P
    P -->|réplica| S
    P -->|WAL + base diária| B
```

- **Servidores:** duas ou mais instâncias do app atrás de um proxy, Postgres
  primário com uma réplica em outra zona e failover gerenciado (Postgres
  gerenciado com alta disponibilidade, ou uma ferramenta como o Patroni operada
  pela sua equipe). Exemplos para dimensionar:
  - Nuvem: 2 × Hetzner CCX33 (8 vCPU, 32 GB; 141,49 EUR cada uma em
    Ashburn) para primário e réplica + 2 × CCX13 para o app (43,99 EUR cada
    uma) = 370,96 EUR por mês (uns 397 USD, 7.930 MXN).
  - Dedicados: 3 × Hetzner AX42 (99 EUR cada um) = 297 EUR por mês (uns
    318 USD) mais 147 EUR de setup.
  - Postgres gerenciado com nó em espera (DigitalOcean): cada nó em
    espera custa o mesmo que o primário; a página publica o plano de
    alta disponibilidade a partir de 30 USD o nó de 2 GiB, e para este volume
    são necessários nós muito maiores (cote na calculadora deles).
  - Testes, desenvolvimento e arquivo histórico em máquinas à parte, menores:
    **estimado** de 70 a 150 USD por mês entre as três.
  - Faixa mensal de servidores: **uns 400 a 1.200 USD** (8.000 a 24.000 MXN).
- **Rede:** site survey por armazém; 20 a 60 pontos de acesso (U7 Pro a
  4.680 MXN: 93.600 a 280.800 MXN, uns 4.680 a 14.040 USD) ou equipamento
  industrial onde houver frio, poeira ou altura; gateway redundante; cabeamento
  estruturado (**suposição** de 5.000 a 20.000 USD por site). Dois provedores de
  internet por site.
- **Equipamentos do galpão:** 60 a 200 coletores Zebra TC22 (1.529,24 USD:
  91.750 a 305.850 USD) com contrato de serviço; 10 a 30 impressoras;
  portais RFID (FX9600, 1.479,97 USD cada um); esteiras, luzes ou robôs com o
  gateway ([automação](manuales/equipos/automatizacion.md)).
- **Energia:** Smart-UPS por rack e, no site do servidor se houver um,
  gerador de emergência (cotação local, sem valor aqui).
- **Backups:** externo imutável em outra região e outro provedor, PITR,
  retenção conforme a auditoria (por exemplo, 35 dias de PITR e backups
  mensais por anos no arquivo). De 2 a 5 TB no B2: 13,90 a 34,75 USD por
  mês.
- **Monitoramento e logs:** Grafana Cloud Pro (a partir de 19 USD por mês mais uso;
  **estimado** de 50 a 300 USD por mês com este volume) ou uma stack própria;
  alertas para o plantão; os alertas de segurança do sistema enviados para fora do
  servidor.
- **Segurança:** chaves físicas para todo o pessoal com permissões de
  administração, revisão trimestral de acessos, testes de intrusão
  anuais (cotação à parte), segregação de funções com aprovações.
- **Ambientes:** os quatro, com o fluxo de [ambientes](manuales/ambientes.md)
  e o CI/CD sugerido ali (seção 16).
- **Implantação:** **suposição** de 400 a 1.200 horas (10.000 a 96.000 USD)
  em ondas de armazéns, com piloto e entrada em operação acompanhada no galpão.
- **Suporte 24/7 com tempo de resposta:** plantões próprios ou contratados;
  **suposição** de 2.000 a 8.000 USD por mês conforme o tempo de resposta.

## 7. Custo inicial e mensal por nível

Tudo em USD, com o equivalente aproximado em MXN (× 20). "Suposição" marca
as linhas sem fonte pública; o resto sai da
[seção 10](#10-fontes-e-data-da-consulta). No nível alto, a rede e o
cabeamento são de **um site**: some-os para cada armazém.

**Custo inicial (compra única):**

| Item | Baixo | Médio | Alto |
|---|---|---|---|
| Servidor no local (opcional; na nuvem é 0) | 0 | 0 a 3.499 | 0 a 10.500 (3 torres) |
| Rede: pontos de acesso, gateway, switch | 470 a 710 | 1.300 a 3.000 | 6.000 a 18.000 |
| Cabeamento (suposição) | 100 a 300 | 1.000 a 3.000 | 5.000 a 20.000 |
| Coletores ou celulares | 300 a 4.800 | 9.000 a 76.500 | 91.750 a 305.850 |
| Impressoras de etiquetas | 312 a 790 | 940 a 4.740 | 7.900 a 23.700 |
| Balanças | 0 a 1.099 | 1.099 a 3.300 | 3.300 a 11.000 |
| RFID (se for o caso) | 0 | 0 a 3.000 | 5.900 a 14.800 + antenas |
| Nobreak | 257 | 733 a 2.200 | 2.200 a 7.300 |
| Chaves físicas para a administração | 0 a 140 | 345 | 690 a 1.400 |
| Implantação e capacitação (suposição) | 0 a 4.800 | 3.000 a 24.000 | 10.000 a 96.000 |
| **Total inicial estimado** | **uns 1.400 a 12.900 USD** (28.000 a 258.000 MXN) | **uns 17.400 a 123.600 USD** (348.000 a 2,5 milhões de MXN) | **uns 132.700 a 508.600 USD** (2,7 a 10,2 milhões de MXN) |

**Custo mensal:**

| Item | Baixo | Médio | Alto |
|---|---|---|---|
| Servidores de produção | 0 a 29 | 106 a 209 | 318 a 1.050 |
| Servidores de testes, desenvolvimento e arquivo | 0 | 24 a 29 | 70 a 150 |
| Backup externo com Object Lock | menos de 1 | 4 a 7 | 14 a 35 |
| Internet de reserva (suposição) | 15 a 35 | 30 a 80 | 100 a 300 por site |
| Monitoramento e logs | 0 | 0 a 50 | 50 a 300 |
| Domínio e e-mail de alertas | 1 a 2 | 1 a 2 | 2 a 5 |
| Suporte (suposição) | 0 (interno) | 250 a 1.600 | 2.000 a 8.000 |
| **Total mensal estimado** | **uns 16 a 67 USD** (320 a 1.340 MXN) | **uns 415 a 1.980 USD** (8.300 a 39.600 MXN) | **uns 2.550 a 9.840 USD** (51.000 a 197.000 MXN) |

Licença do WMS nos três níveis: **0**. Os contratos de serviço dos
coletores (por exemplo, 372 a 647 USD por equipamento em 3 anos no TC22) não estão
na tabela mensal: some-os se você os comprar.

```mermaid
flowchart LR
    Q1{"Quantas pessoas<br/>operam ao mesmo tempo?"} -->|até 10| B["Nível baixo"]
    Q1 -->|10 a 60| Q2{"Opera 24/7 ou<br/>tem auditoria externa?"}
    Q1 -->|mais de 60| A["Nível alto"]
    Q2 -->|não| M["Nível médio"]
    Q2 -->|sim| Q3{"Quanto custa<br/>uma hora sem sistema?"}
    Q3 -->|menos que uma máquina<br/>extra por mês| M
    Q3 -->|mais| A
```

## 8. Como economizar

Na ordem de quanto economizam:

1. **Celulares com o PWA em vez de coletores.** O coletor é a linha
   mais cara. O PWA funciona em qualquer Android ou iPhone com a câmera como
   leitor; um celular robusto custa menos da metade de um coletor
   (599,99 contra 1.529,24 USD nas fontes deste documento). Compre
   coletores só para quem escaneia centenas de vezes por turno, onde o
   leitor dedicado de fato economiza tempo, e use celulares para supervisão,
   contagens e recebimento. Teste primeiro no galpão: as telas têm botões
   de 44 px ou mais e funcionam com luvas finas
   ([acessibilidade](manuales/accesibilidad.md)).
2. **Impressoras recondicionadas com garantia.** Uma ZD420 recondicionada com
   um ano de garantia custa 311,99 USD contra 789,96 USD de uma ZD421 nova.
   Compre de quem der garantia por escrito; evite equipamento usado sem teste.
3. **Servidor em nuvem econômica ou no local, conforme o seu caso.** Para um
   armazém pequeno com boa internet, uma máquina de 6 a 29 USD por mês é mais
   barata do que comprar e manter um servidor. Para um CD com internet ruim
   ou com muitos anos pela frente, um servidor no local (compra única) mais um
   backup externo de alguns dólares por mês pode sair mais barato em 3 anos;
   faça a conta com a energia elétrica, o nobreak e quem cuida dele.
4. **Não pague alta disponibilidade antes de precisar.** PITR com backup
   externo recupera até o minuto em uma máquina nova. Pague a réplica quando uma
   hora sem sistema custar mais do que a máquina extra.
5. **Um único servidor de testes para tudo.** Testes e desenvolvimento podem
   ficar na mesma máquina pequena enquanto a equipe for pequena; o arquivo
   histórico pode ser uma cópia que só é ligada quando há auditoria.
6. **Monitoramento e certificados grátis.** Caddy com Let's Encrypt, Uptime Kuma
   ou o plano gratuito do Grafana Cloud bastam para os níveis baixo e
   médio.
7. **Site survey antes de comprar Wi-Fi.** Comprar pontos de acesso a
   mais ou do tipo errado é caro; um mal posicionado deixa o
   coletor lento mesmo que o servidor seja rápido.
8. **Implantação com os manuais e a demo.** Os manuais de
   administração e a demo por nicho (`pnpm seed:nicho`) permitem que
   alguém da empresa faça grande parte da configuração; contrate horas
   para o difícil (integração com o ERP, regras, entrada em operação no galpão).
9. **Migre com modelos, não à mão.** A [migração](migracion.md) com simulação
   evita horas de digitação e erros que depois custam estoque.

## 9. O que não foi testado (com honestidade)

- Nenhuma destas configurações foi medida no provedor citado. As
  medições são de uma máquina de desenvolvimento de 4 CPU
  ([seção 2](#2-de-onde-vêm-os-tamanhos-o-que-foi-medido)).
- Duas instâncias do app ao mesmo tempo e o banco em outra máquina estão
  contemplados no código (trava de migrações, worker com
  `SKIP LOCKED`), mas **não foram medidos**.
- Alta disponibilidade do Postgres (réplica com failover) não vem no
  projeto: vem do provedor ou de uma ferramenta à parte, e não foi
  testada com este sistema.
- Todos os equipamentos do galpão (coletores, impressoras, balanças, RFID) foram testados com
  simuladores ([equipamentos](manuales/equipos/README.md)).
- As horas de consultoria, o cabeamento, a internet de reserva e o suporte
  são suposições sem fonte pública: peça pelo menos três cotações.

## 10. Fontes e data da consulta

Todas consultadas em **23 de dezembro de 2026**. Preços sem IVA, salvo quando a
fonte diz outra coisa.

| Item | Preço usado | Fonte |
|---|---|---|
| Taxa de câmbio USD | 19,9640 MXN por USD (FIX, 22 dez 2026) | [banxico.org.mx, tipo de cambio FIX](https://www.banxico.org.mx/tipcamb/tipCamMIAction.do?idioma=sp) |
| Taxa de câmbio EUR | 21,3585 MXN por EUR (22 dez 2026) | [banxico.org.mx, otras divisas](https://www.banxico.org.mx/tipcamb/otrasDivAction.do?idioma=sp) |
| DigitalOcean Droplets | Basic 4 GiB/2 vCPU 24 USD; Basic 8 GiB/4 vCPU 48 USD; General Purpose 16 GiB/4 vCPU 126 USD; backup +20 % semanal ou +30 % diário | [digitalocean.com/pricing/droplets](https://digitalocean.com/pricing/droplets) |
| DigitalOcean Postgres gerenciado | Nó único a partir de 15 USD; alta disponibilidade a partir de 30 USD o nó de 2 GiB; cada nó em espera custa o mesmo que o primário | [docs.digitalocean.com, PostgreSQL pricing](https://docs.digitalocean.com/products/databases/postgresql/details/pricing/) |
| Hetzner Cloud CCX | CCX13 43,99 EUR, CCX23 87,99 EUR, CCX33 141,49 EUR (Ashburn) | [hetzner.com/cloud/general-purpose](https://www.hetzner.com/cloud/general-purpose) |
| Hetzner Cloud CX23 | 5,99 EUR (consulta do README, 19 dez 2026) | [hetzner.com/cloud/cost-optimized](https://www.hetzner.com/cloud/cost-optimized) |
| Hetzner AX42 (dedicado) | 99 EUR por mês + 49 EUR de setup | [hetzner.com/dedicated-rootserver/ax42](https://hetzner.com/dedicated-rootserver/ax42) |
| Dell PowerEdge T160 | A partir de 3.499 USD | [dell.com, PowerEdge T160](https://www.dell.com/en-us/shop/ipovw/poweredge-t160) |
| Backblaze B2 | 6,95 USD por TB por mês; egresso grátis até 3 vezes o volume armazenado | [backblaze.com/cloud-storage/pricing](https://www.backblaze.com/cloud-storage/pricing) |
| Ubiquiti U7 Pro (México) | 4.680 MXN (5.157 com acréscimo por RFC, o cadastro de contribuinte mexicano) | [mx.store.ui.com, U7 Pro](https://mx.store.ui.com/mx/en/products/u7-pro) |
| Ubiquiti Cloud Gateway Ultra (México) | 2.588 MXN (2.851 com acréscimo por RFC) | [mx.store.ui.com, UCG Ultra](https://mx.store.ui.com/mx/en/products/ucg-ultra) |
| Ubiquiti USW Lite 8 PoE | 109 USD | [store.ui.com, Lite 8 PoE](https://store.ui.com/products/usw-lite-8-poe) |
| Samsung Galaxy XCover7 Pro | 599,99 USD, desbloqueado, 128 GB | [samsung.com/us, XCover7 Pro](https://www.samsung.com/us/business/smartphones/galaxy-xcover7-pro/buy) |
| Zebra TC22 | 1.529,24 USD; serviço de 3 anos 372,13 a 647,13 USD | [barcodesinc.com, TC22](https://www.barcodesinc.com/zebra/part-wlmt0-t22b6cbc2-na.htm) |
| Zebra ZD421 (nova, 203 dpi) | 789,96 USD | [barcodesinc.com, ZD421](https://www.barcodesinc.com/zebra/part-zd4a042-301x01ez.htm) |
| Zebra ZD420 recondicionada | 311,99 USD, um ano de garantia | [pcliquidations.com, ZD420](https://www.pcliquidations.com/p112478-zebra-zd420-usb-wifi) |
| Balança Ohaus Defender 3000 | 1.099 USD, RS-232 incluído | [globalindustrial.com, Defender 3000](https://www.globalindustrial.com/p/defender153-3000-ntep-bench-scale-150-lb-x-002-lb) |
| Leitor RFID Zebra FX9600 (4 portas) | 1.479,97 USD | [barcodesinc.com, FX9600](https://www.barcodesinc.com/zebra/part-fx9600-42325a56-wr.htm) |
| Nobreak APC Back-UPS Pro 1000 VA | 257 USD | [dell.com, Back-UPS Pro 1000](https://dell.com/en-us/shop/apc-back-ups-pro-br-ups-ac-120-v-600-watt-1000-va-usb-serial-output-connectors-10-black/apd/aa041414/power-cooling-data-center-infrastructure) |
| Nobreak APC Smart-UPS 1500 VA | 732,99 USD | [cdw.com, SMT1500C](https://www.cdw.com/product/APC-Smart-UPS-1500VA-LCD-UPS/1934415) |
| Chave YubiKey 5 NFC | 68,78 USD | [staples.com, YubiKey 5 NFC](https://www.staples.com/yubico-yubikey-5-nfc-security-key-usb-a-nfc-black-100870/product_IM1910J38) |
| Grafana Cloud | Grátis: 10.000 séries, 50 GB de logs e 50 GB de traces, 14 dias; Pro a partir de 19 USD por mês | [grafana.com, pricing](https://grafana.com/products/cloud/pricing/) |
| Amazon SES | 0,10 USD por mil e-mails (sem plano, sem mínimo) | [aws.amazon.com/ses/pricing](https://aws.amazon.com/ses/pricing/) |
| Domínio | Preço de atacado do registro, sem acréscimo na renovação | [cloudflare.com, dominios .com](https://www.cloudflare.com/application-services/products/registrar/buy-com-domains) |
| Tarifas de internet no México | Registro público de tarifas | [tarifas.ift.org.mx](https://tarifas.ift.org.mx) |

Os nomes de provedores e modelos são exemplos com preço público para
poder fazer contas; este projeto não recomenda nenhum nem tem relação com
nenhum deles. Use o equivalente que você conseguir com garantia na sua cidade.
