# environment

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/environment.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 0 · Consultas: 2

## Consultas (somente leitura)

### `view.environment_compare`

Compara um pacote de configuração com este ambiente: novo, alterado (antes e depois), só no destino e conflitos. Sem simulação; a rota POST /api/environment/compare e `pnpm entorno:comparar` também simulam cada mudança.

Somente leitura. Permissão: `environment.compare`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `paquete` | qualquer | sim |  |
| `archivarSobrantes` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.environment_compare
Content-Type: application/json

{
  "input": {
    "paquete": null
  }
}
```

### `view.environment_export`

Configuração e dados mestres deste ambiente como pacote por código (sem ids, tokens nem dados pessoais) para levá-la a outro ambiente. Seções: roles, duenos, clases, familias, tipos_ubicacion, almacenes, zonas, ubicaciones, articulos, grupos_almacenaje, grupos_asignaciones, compatibilidad, campos_personalizados, ajustes, reglas_propias, plantillas_ola, equipos, vistas_por_rol, disenos.

Somente leitura. Permissão: `environment.export`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `secciones` | lista de texto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.environment_export
Content-Type: application/json

{
  "input": {}
}
```
