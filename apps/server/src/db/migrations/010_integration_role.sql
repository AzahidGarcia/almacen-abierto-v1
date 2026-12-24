-- Rol base "integration" para organizaciones creadas antes de que existiera.
-- Solo lo que un conector suele necesitar; cada llave puede tener aún menos.
INSERT INTO wms.role (org_id, code, name, permissions)
SELECT o.id, 'integration', 'Integración (sistemas externos)',
       ARRAY['order.create','order.cancel','asn.create','asn.cancel','item.create','view.inventory','view.orders','view.order','view.asns','view.warehouses']
FROM wms.organization o
ON CONFLICT (org_id, code) DO NOTHING;
