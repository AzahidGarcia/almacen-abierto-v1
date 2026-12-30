# Segurança: usuários, perfis, chaves e aprovações

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/security.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 14 · Consultas: 8

## Comandos

### `apikey.create`

Cria uma chave de API com permissões mínimas. A chave aparece uma única vez.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `apikey.create` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `name` | texto (1 a 80 caracteres) | sim |  |
| `permissions` | lista de texto (mínimo 1) | sim |  |
| `warehouseCode` | texto | não |  |
| `expiresInDays` | inteiro (≥ 1, ≤ 730) | não | `365` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/apikey.create
Content-Type: application/json

{
  "input": {
    "name": "Nombre de ejemplo",
    "permissions": [
      "texto"
    ]
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Uma chave de API não pode ter todas as permissões: liste só as necessárias.

### `apikey.revoke`

Revoga uma chave de API imediatamente.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `apikey.revoke` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `id` | texto (formato uuid) | sim |
| `reason` | texto (pelo menos 3 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/apikey.revoke
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei uma chave ativa com esse id.

### `apikey.rotate`

Rotaciona uma chave de API: cria uma nova com as mesmas permissões e mantém a anterior viva só por algumas horas para trocá-la sem interromper o serviço.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `apikey.rotate` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `id` | texto (formato uuid) | sim |  |
| `graceHours` | inteiro (≥ 0, ≤ 168) | não | `24` |
| `expiresInDays` | inteiro (≥ 1, ≤ 730) | não | `365` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/apikey.rotate
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei uma chave ativa com esse id.

### `approval.decide`

Aprova ou rejeita uma solicitação de outra pessoa. Ao aprovar, o comando é executado nesse momento.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `approval.decide` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `approvalId` | texto (formato uuid) | sim |
| `decision` | um de: `approve`, `reject` | sim |
| `note` | texto (até 500 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/approval.decide
Content-Type: application/json

{
  "input": {
    "approvalId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "decision": "approve"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a solicitação.
- `conflict` (409): A solicitação já está ….
- `forbidden` (403): Você não pode aprovar a sua própria solicitação: tem que ser outra pessoa.
- `forbidden` (403): Só uma pessoa pode aprovar.
- `forbidden` (403): A solicitação é de um armazém fora do seu alcance.
- `forbidden` (403): Para aprovar uma ação destrutiva, você precisa ter entrado com segundo fator (MFA).
- `forbidden` (403): Para aprovar, você também precisa da permissão "…".
- `conflict` (409): Quem fez a solicitação não está mais ativo; a solicitação não pode ser executada.
- `forbidden` (403): A solicitação é de alguém que trabalha com depositantes fora do seu alcance.

### `me.mfa_begin`

Gera um segredo TOTP para ativar o segundo fator com um app autenticador. Se já estava ativo, pede o código atual.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `me.mfa_begin` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `currentCode` | texto (padrão `^\d{6}$`) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/me.mfa_begin
Content-Type: application/json

{
  "input": {}
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `forbidden` (403): Só para pessoas.
- `forbidden` (403): Você já tem segundo fator: para trocá-lo, digite o código atual do seu app.

### `me.mfa_confirm`

Confirma o segundo fator com o código do app.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `me.mfa_confirm` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (padrão `^\d{6}$`) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/me.mfa_confirm
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): O código não coincide. Verifique a hora do seu celular.

### `role.upsert`

Cria ou muda um perfil com a lista de permissões dele. Não deixa a organização sem nenhum administrador.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `role.upsert` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (padrão `^[a-z0-9_-]+$`) | sim |
| `name` | texto (pelo menos 1 caracteres) | sim |
| `permissions` | lista de texto (mínimo 1) | sim |
| `description` | texto (até 500 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/role.upsert
Content-Type: application/json

{
  "input": {
    "code": "codigo-1",
    "name": "Nombre de ejemplo",
    "permissions": [
      "texto"
    ]
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `forbidden` (403): Só um administrador pode criar perfis com todas as permissões.
- `forbidden` (403): Só um administrador pode alterar um perfil de administração.

### `security_alert.resolve`

Marca um alerta de segurança como revisado.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `security_alert.resolve` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `id` | texto (formato uuid) | sim |
| `note` | texto (pelo menos 3 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/security_alert.resolve
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei um alerta aberto com esse id.

### `user.archive`

Desativa um usuário e encerra as sessões dele. Exige aprovação.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `user.archive` | pode pedi-la | sim (conta para o congelamento por rajadas; a aprovação exige MFA) | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `username` | texto (3 a 80 caracteres, padrão `^[a-z0-9._@-]+$`) | sim |
| `reason` | texto (pelo menos 5 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/user.archive
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Você não pode desativar o seu próprio usuário.

### `user.create`

Cria um usuário com seus perfis e seu alcance (armazéns e depositantes).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `user.create` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `username` | texto (3 a 80 caracteres, padrão `^[a-z0-9._@-]+$`) | sim |  |
| `displayName` | texto (1 a 120 caracteres) | sim |  |
| `password` | texto (10 a 200 caracteres) | sim |  |
| `roles` | lista de texto (mínimo 1) | sim |  |
| `warehouseCodes` | lista de texto | não | `[]` |
| `allWarehouses` | sim/não | não | `false` |
| `ownerCodes` | lista de texto | não | `[]` |
| `allOwners` | sim/não | não | `true` |
| `mustChangePassword` | sim/não | não | `true` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/user.create
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "displayName": "Nombre de ejemplo",
    "password": "texto",
    "roles": [
      "texto"
    ]
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei algum dos perfis indicados (ou está arquivado).
- `forbidden` (403): Só um administrador pode criar outro administrador.

### `user.reset_password`

Define uma senha temporária; o usuário deve trocá-la ao entrar.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `user.reset_password` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `username` | texto (3 a 80 caracteres, padrão `^[a-z0-9._@-]+$`) | sim |
| `password` | texto (10 a 200 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/user.reset_password
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "password": "texto"
  }
}
```

### `user.set_roles`

Substitui os perfis de um usuário.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `user.set_roles` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `username` | texto (3 a 80 caracteres, padrão `^[a-z0-9._@-]+$`) | sim |
| `roles` | lista de texto (mínimo 1) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/user.set_roles
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "roles": [
      "texto"
    ]
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei algum dos perfis indicados (ou está arquivado).
- `forbidden` (403): Só um administrador pode dar o perfil de administração.

### `user.set_scope`

Define a quais armazéns e depositantes um usuário tem acesso.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `user.set_scope` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `username` | texto (3 a 80 caracteres, padrão `^[a-z0-9._@-]+$`) | sim |  |
| `warehouseCodes` | lista de texto | não | `[]` |
| `allWarehouses` | sim/não | não | `false` |
| `ownerCodes` | lista de texto | não | `[]` |
| `allOwners` | sim/não | não | `true` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/user.set_scope
Content-Type: application/json

{
  "input": {
    "username": "operador1"
  }
}
```

### `user.unfreeze`

Libera um usuário congelado por segurança, depois de revisar o alerta.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `user.unfreeze` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `username` | texto (3 a 80 caracteres, padrão `^[a-z0-9._@-]+$`) | sim |
| `note` | texto (pelo menos 5 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/user.unfreeze
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "note": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `forbidden` (403): Você não pode liberar o seu próprio usuário: peça a outra pessoa.

## Consultas (somente leitura)

### `view.api_keys`

Chaves de API (sem o segredo).

Somente leitura. Permissão: `view.api_keys`.

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.api_keys
Content-Type: application/json

{
  "input": {}
}
```

### `view.approvals`

Solicitações de aprovação dentro do seu alcance (armazéns e depositantes), mais as que você pediu.

Somente leitura. Permissão: `view.approvals`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `status` | um de: `pending`, `approved`, `rejected`, `executed`, `failed` | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.approvals
Content-Type: application/json

{
  "input": {}
}
```

### `view.audit`

Log de auditoria.

Somente leitura. Permissão: `view.audit`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `entity` | texto | não |  |
| `entityId` | texto | não |  |
| `limit` | inteiro (≤ 1000) | não | `200` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.audit
Content-Type: application/json

{
  "input": {}
}
```

### `view.me`

Seu usuário, permissões e alcance.

Somente leitura. Permissão: `me.view`.

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.me
Content-Type: application/json

{
  "input": {}
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o usuário "…".
- `invalid` (422): Indique pelo menos um armazém ou marque todos os armazéns.
- `invalid` (422): Indique pelo menos um depositante ou marque todos os depositantes.
- `forbidden` (403): Você não pode dar acesso a armazéns fora do seu próprio alcance.
- `conflict` (409): Essa mudança deixaria a organização sem nenhum administrador ativo. Primeiro dê o perfil de administração a outra pessoa.

### `view.roles`

Perfis e permissões.

Somente leitura. Permissão: `view.roles`.

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.roles
Content-Type: application/json

{
  "input": {}
}
```

### `view.security_activity`

Atividade sensível dos últimos minutos comparada com os limites de alerta (configurações, arquivamentos, permissões, exportações, acessos sem sucesso).

Somente leitura. Permissão: `view.security_activity`.

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.security_activity
Content-Type: application/json

{
  "input": {}
}
```

### `view.security_alerts`

Alertas de segurança.

Somente leitura. Permissão: `view.security_alerts`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `open` | sim/não | não | `true` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.security_alerts
Content-Type: application/json

{
  "input": {}
}
```

### `view.users`

Usuários, perfis e estado de segurança.

Somente leitura. Permissão: `view.users`.

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.users
Content-Type: application/json

{
  "input": {}
}
```
