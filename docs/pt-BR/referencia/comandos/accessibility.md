# Acessibilidade

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/accessibility.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 1 · Consultas: 1

## Comandos

### `me.set_accessibility`

Salva suas preferências de acessibilidade (contraste, letra, som, vibração, voz e aviso de sessão). Só muda como sua tela aparece e soa.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `me.set_accessibility` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `prefs` | objeto | sim |  |
| `prefs.contrast` | um de: `normal`, `alto`, `alto-oscuro` | não |  |
| `prefs.textScale` | número (≥ 1, ≤ 2) | não |  |
| `prefs.reduceMotion` | sim/não | não |  |
| `prefs.sound` | sim/não | não |  |
| `prefs.soundVolume` | número (≥ 0.1, ≤ 1) | não |  |
| `prefs.vibration` | sim/não | não |  |
| `prefs.voice` | sim/não | não |  |
| `prefs.voiceConfirm` | sim/não | não |  |
| `prefs.voiceRate` | número (≥ 0.5, ≤ 2) | não |  |
| `prefs.sessionWarningMinutes` | inteiro (≥ 1, ≤ 120) | não |  |
| `replace` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/me.set_accessibility
Content-Type: application/json

{
  "input": {
    "prefs": {}
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `forbidden` (403): Só para pessoas.

## Consultas (somente leitura)

### `view.my_accessibility`

Suas preferências de acessibilidade e os tempos de sessão da sua organização.

Somente leitura. Permissão: `me.view`.

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.my_accessibility
Content-Type: application/json

{
  "input": {}
}
```
