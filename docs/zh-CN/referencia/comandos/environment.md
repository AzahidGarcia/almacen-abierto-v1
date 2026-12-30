# environment

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/environment.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：0 · 查询：2

## 查询（只读）

### `view.environment_compare`

把配置包与本环境比较：新增、变更（前后）、仅在目标环境和冲突。不试运行；路由 POST /api/environment/compare 和 `pnpm entorno:comparar` 还会试运行每项变更。

只读。权限：`environment.compare`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `paquete` | 任意 | 是 |  |
| `archivarSobrantes` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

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

把本环境的配置和主数据按编码打包（不含 id、令牌和个人数据），以便带到另一个环境。分区：roles、duenos、clases、familias、tipos_ubicacion、almacenes、zonas、ubicaciones、articulos、grupos_almacenaje、grupos_asignaciones、compatibilidad、campos_personalizados、ajustes、reglas_propias、plantillas_ola、equipos、vistas_por_rol、disenos。

只读。权限：`environment.export`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `secciones` | 文本 列表 | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.environment_export
Content-Type: application/json

{
  "input": {}
}
```
