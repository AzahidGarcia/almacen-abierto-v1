// Forma mínima de JSON Schema que usan las plantillas y los formularios.
//
// Lo usan modules/imports.ts (plantillas de carga) y http/app.ts (esquemas de
// entrada que devuelve /api/meta).
export interface JsonSchema {
  type?: string | string[]; properties?: Record<string, JsonSchema>; required?: string[]; items?: JsonSchema;
  enum?: unknown[]; default?: unknown; description?: string; pattern?: string; anyOf?: JsonSchema[];
}
