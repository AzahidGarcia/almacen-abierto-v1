// mover-rs: prototipo de "inventory.move" en Rust (ola 4, rama ola4-rust).
//
// NO lo usa el servidor. Sirve para medir si escribir el camino caliente en
// Rust ayuda frente a TypeScript. Ver docs/adr/0009-rust-rutas-calientes.md.
//
// Hace exactamente lo mismo que native/bench/variantes.ts:
//   modo "cliente": 2 viajes a la base (lecturas + bloqueo, luego escrituras + COMMIT)
//   modo "funcion": 1 viaje, llamando wms_proto.mover() (native/sql/mover_rapido.sql)
// Si el caso no es simple, responde "camino normal" y quien lo llamó ejecuta
// el comando de siempre en TypeScript.
//
// Dos formas de correrlo:
//   mover-rs serve URL
//       Lee una petición JSON por línea en stdin y responde una línea JSON en
//       stdout. Lo usa la prueba de paridad (native/bench/paridad.ts).
//   mover-rs bench URL MODO ARCHIVO CONCURRENCIA CALENTAR ORG ACTOR
//       Ejecuta los movimientos del archivo con N conexiones a la vez e
//       imprime tiempos y CPU (propia y de los procesos de Postgres que lo
//       atendieron). Lo usa native/bench/medir.ts.
use serde::Deserialize;
use serde_json::{Value, json};
use std::sync::Arc;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::Instant;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio_postgres::error::SqlState;
use tokio_postgres::types::ToSql;
use tokio_postgres::{Client, NoTls, Row, Statement};

/// Lista de parámetros de una consulta.
type Params<'a> = Vec<&'a (dyn ToSql + Sync)>;
use uuid::Uuid;

/// Una petición: quién mueve y la entrada ya validada (como la deja zod).
#[derive(Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct Peticion {
    modo: String,
    org: Uuid,
    actor_kind: String,
    actor_id: Option<Uuid>,
    input: Value,
    scope_warehouses: Option<Vec<Uuid>>,
    scope_owners: Option<Vec<Uuid>>,
}

/// Resultado de un intento: hecho por el camino rápido, o el motivo para usar el normal.
enum Salida {
    Hecho(Value),
    CaminoNormal(String),
}

/// Consultas preparadas una vez por conexión (postgres.js hace lo mismo).
struct Consultas {
    org: Statement,
    usuario: Statement,
    bitacora: Statement,
    hechos: Statement,
    saldo: Statement,
    descontar: Statement,
    sumar: Statement,
    movimiento: Statement,
    evento: Statement,
    cerrar: Statement,
    funcion: Statement,
}

async fn preparar(c: &Client) -> Result<Consultas, tokio_postgres::Error> {
    Ok(Consultas {
        org: c.prepare("SELECT set_config('wms.org_id', $1, true)").await?,
        usuario: c
            .prepare("SELECT frozen_at IS NOT NULL OR archived_at IS NOT NULL AS inactivo FROM wms.app_user WHERE id = $1")
            .await?,
        bitacora: c
            .prepare(
                "INSERT INTO wms.command_log (org_id, command_name, layer, idempotency_key, actor_kind, actor_id, proposed_by_ai, payload)
                 VALUES ($1, 'inventory.move', 'core', $2, $3, $4, false, $5)
                 ON CONFLICT (org_id, idempotency_key) DO NOTHING RETURNING id",
            )
            .await?,
        hechos: c.prepare("SELECT * FROM wms_proto.hechos_mover($1, $2, $3, $4, $5)").await?,
        saldo: c
            .prepare(
                "SELECT b.id, b.qty::float8 AS qty, b.allocated_qty::float8 AS allocated_qty
                 FROM wms.inventory_balance b
                 JOIN wms.item i ON i.id = b.item_id AND i.owner_id = b.owner_id
                 JOIN wms.location l ON l.id = b.location_id
                 JOIN wms.warehouse w ON w.id = l.warehouse_id
                 WHERE w.org_id = $1 AND w.code = $2 AND l.code = $3
                   AND i.org_id = $1 AND i.sku = $4 AND i.archived_at IS NULL
                   AND b.lot_id IS NULL AND b.serial IS NULL AND b.lpn_id IS NULL AND b.status = $5
                 FOR UPDATE OF b",
            )
            .await?,
        descontar: c
            .prepare(
                "UPDATE wms.inventory_balance SET qty = qty - ($1::float8)::numeric, allocated_qty = allocated_qty - 0, updated_at = now()
                 WHERE id = $2",
            )
            .await?,
        sumar: c
            .prepare(
                "INSERT INTO wms.inventory_balance (org_id, warehouse_id, location_id, item_id, owner_id, lot_id, serial, lpn_id, status, qty)
                 VALUES ($1, $2, $3, $4, $5, NULL, NULL, NULL, $6, ($7::float8)::numeric)
                 ON CONFLICT (location_id, item_id, owner_id, lot_id, serial, lpn_id, status)
                 DO UPDATE SET qty = wms.inventory_balance.qty + EXCLUDED.qty, updated_at = now()",
            )
            .await?,
        movimiento: c
            .prepare(
                "INSERT INTO wms.inventory_movement (org_id, warehouse_id, movement_type, category, item_id, owner_id, lot_id, serial,
                   from_location_id, from_lpn_id, from_status, to_location_id, to_lpn_id, to_status, qty, reason_code, note, command_log_id, created_by)
                 VALUES ($1, $2, 'move', 'operational', $3, $4, NULL, NULL, $5, NULL, $6, $7, NULL, $6, ($8::float8)::numeric, NULL, $9, $10, $11)
                 RETURNING id",
            )
            .await?,
        evento: c
            .prepare(
                "INSERT INTO wms.outbox_event (org_id, event_type, payload, command_log_id)
                 VALUES ($1, 'inventory.moved', jsonb_build_object(
                   'movementId', currval(pg_get_serial_sequence('wms.inventory_movement', 'id')), 'type', 'move', 'category', 'operational',
                   'itemId', $2::uuid, 'qty', $3::float8, 'from', $4::uuid, 'to', $5::uuid, 'warehouseId', $6::uuid), $7)",
            )
            .await?,
        cerrar: c
            .prepare(
                "UPDATE wms.command_log SET status = 'done', finished_at = now(),
                   result = jsonb_build_object('movementId', currval(pg_get_serial_sequence('wms.inventory_movement', 'id')), 'qty', $1::float8)
                 WHERE id = $2",
            )
            .await?,
        funcion: c
            .prepare("SELECT wms_proto.mover($1, $2, $3, $4, $5, $6::uuid[], $7::uuid[])")
            .await?,
    })
}

/// Ids que hacen falta para escribir (salen de wms_proto.hechos_mover()).
struct Ids {
    warehouse_id: Option<Uuid>,
    item_id: Option<Uuid>,
    owner_id: Option<Uuid>,
    from_id: Option<Uuid>,
    to_id: Option<Uuid>,
}

/// Motivo para usar el camino normal, o None si el caso es simple.
/// Es la misma lista que motivoCaminoNormal() en TypeScript y que la función SQL.
fn motivo_camino_normal(r: &Row, qty: f64, p: &Peticion) -> Option<&'static str> {
    let b = |col: &str| r.get::<_, Option<bool>>(col).unwrap_or(false);
    let txt = |col: &str| r.get::<_, Option<String>>(col);
    let warehouse: Option<Uuid> = r.get("warehouse_id");
    let owner: Option<Uuid> = r.get("owner_id");
    let from: Option<Uuid> = r.get("from_id");
    let to: Option<Uuid> = r.get("to_id");
    let role = txt("to_role").unwrap_or_default();
    let storage_like = ["storage", "pick", "quarantine", "returns"].contains(&role.as_str());

    let Some(w) = warehouse else {
        return Some("almacén");
    };
    if b("warehouse_archived") {
        return Some("almacén");
    }
    if p.scope_warehouses.as_ref().is_some_and(|s| !s.contains(&w)) {
        return Some("alcance de almacén");
    }
    if r.get::<_, i32>("item_count") != 1 {
        return Some("artículo no encontrado por SKU o repetido");
    }
    if b("lot_controlled") || b("serial_controlled") {
        return Some("lote o serie");
    }
    if txt("hazard_class").is_some() || b("item_controlled") {
        return Some("peligroso o controlado");
    }
    if let (Some(s), Some(o)) = (&p.scope_owners, owner)
        && !s.contains(&o)
    {
        return Some("alcance de dueño");
    }
    if from.is_none() || to.is_none() || b("from_archived") || b("to_archived") {
        return Some("ubicación");
    }
    if from == to {
        return Some("misma ubicación");
    }
    if r.get::<_, i32>("active_locks") > 0 {
        return Some("bloqueo");
    }
    if storage_like && txt("item_temperature") != txt("to_temperature") {
        return Some("temperatura");
    }
    if storage_like && b("to_floor_height") {
        return Some("altura");
    }
    if b("to_physical_limits") || b("to_rack_loaded") {
        return Some("capacidad física");
    }
    if b("to_divided") || b("to_slot_conflict") {
        return Some("compartimentos o slot");
    }
    if !b("to_mixed_items") && b("to_other_items") {
        return Some("mezcla de artículos");
    }
    if !b("to_mixed_lots") && b("to_same_item_lots") {
        return Some("mezcla de lotes");
    }
    if !b("to_mixed_owners") && b("to_other_owners") {
        return Some("mezcla de dueños");
    }
    if (!b("to_mixed_expiry") || role == "pick") && b("to_same_item") {
        return Some("mezcla de caducidades");
    }
    let content: f64 = r.get("to_content_qty");
    if r.get::<_, Option<f64>>("to_max_units")
        .is_some_and(|max| content + qty > max)
    {
        return Some("capacidad en unidades");
    }
    if b("org_rules") || b("org_group_rules") || b("org_owner_codes") {
        return Some("reglas de la organización");
    }
    None
}

fn texto<'a>(v: &'a Value, campo: &str) -> &'a str {
    v.get(campo).and_then(Value::as_str).unwrap_or("")
}

/// Modo "cliente": la lógica vive en Rust, 2 viajes a la base.
async fn mover_cliente(
    c: &Client,
    q: &Consultas,
    p: &Peticion,
) -> Result<Salida, tokio_postgres::Error> {
    let i = &p.input;
    if i.get("lotCode").is_some() || i.get("serial").is_some() || i.get("ownerCode").is_some() {
        return Ok(Salida::CaminoNormal("entrada".into()));
    }
    let qty = i.get("qty").and_then(Value::as_f64).unwrap_or(0.0);
    let status = texto(i, "status");
    let org_txt = p.org.to_string();
    let llave = Uuid::new_v4().to_string();
    let (bodega, sku, desde, hacia) = (
        texto(i, "warehouseCode"),
        texto(i, "sku"),
        texto(i, "fromLocationCode"),
        texto(i, "toLocationCode"),
    );

    // Viaje 1: try_join! manda todo junto, en este orden, y espera al final.
    // (Los parámetros van en variables porque las consultas los usan hasta terminar.)
    let p_org: Params = vec![&org_txt];
    let p_usuario: Params = vec![&p.actor_id];
    let p_bitacora: Params = vec![&p.org, &llave, &p.actor_kind, &p.actor_id, i];
    let p_hechos: Params = vec![&p.org, &bodega, &sku, &desde, &hacia];
    let p_saldo: Params = vec![&p.org, &bodega, &desde, &sku, &status];
    let viaje1 = tokio::try_join!(
        c.batch_execute("BEGIN"),
        c.query(&q.org, &p_org),
        c.query(&q.usuario, &p_usuario),
        c.query(&q.bitacora, &p_bitacora),
        c.query(&q.hechos, &p_hechos),
        c.query(&q.saldo, &p_saldo),
    );
    let decision = match viaje1 {
        Err(e) => Err(format!("error: {e}")),
        Ok((_, _, usuario, log, hechos, saldo)) => {
            let inactivo = usuario
                .first()
                .map(|r| r.get::<_, bool>("inactivo"))
                .unwrap_or(true);
            if p.actor_kind == "user" && inactivo {
                Err("usuario".to_string())
            } else if log.is_empty() {
                Err("llave repetida".to_string())
            } else if let Some(m) = motivo_camino_normal(&hechos[0], qty, p) {
                Err(m.to_string())
            } else if saldo.len() != 1
                || saldo[0].get::<_, f64>("qty") - saldo[0].get::<_, f64>("allocated_qty") < qty
            {
                Err("saldo".to_string())
            } else {
                let h = &hechos[0];
                let ids = Ids {
                    warehouse_id: h.get("warehouse_id"),
                    item_id: h.get("item_id"),
                    owner_id: h.get("owner_id"),
                    from_id: h.get("from_id"),
                    to_id: h.get("to_id"),
                };
                Ok((
                    log[0].get::<_, Uuid>("id"),
                    saldo[0].get::<_, Uuid>("id"),
                    ids,
                ))
            }
        }
    };
    let (log_id, saldo_id, h) = match decision {
        Ok(x) => x,
        Err(motivo) => {
            c.batch_execute("ROLLBACK").await?;
            return Ok(Salida::CaminoNormal(motivo));
        }
    };

    // Viaje 2: escrituras en el orden de applyMovement y del bus, y COMMIT.
    let nota: Option<&str> = i.get("note").and_then(Value::as_str);
    let p_descontar: Params = vec![&qty, &saldo_id];
    let p_sumar: Params = vec![
        &p.org,
        &h.warehouse_id,
        &h.to_id,
        &h.item_id,
        &h.owner_id,
        &status,
        &qty,
    ];
    let p_mov: Params = vec![
        &p.org,
        &h.warehouse_id,
        &h.item_id,
        &h.owner_id,
        &h.from_id,
        &status,
        &h.to_id,
        &qty,
        &nota,
        &log_id,
        &p.actor_id,
    ];
    let p_evento: Params = vec![
        &p.org,
        &h.item_id,
        &qty,
        &h.from_id,
        &h.to_id,
        &h.warehouse_id,
        &log_id,
    ];
    let p_cerrar: Params = vec![&qty, &log_id];
    let viaje2 = tokio::try_join!(
        c.execute(&q.descontar, &p_descontar),
        c.execute(&q.sumar, &p_sumar),
        c.query_one(&q.movimiento, &p_mov),
        c.execute(&q.evento, &p_evento),
        c.execute(&q.cerrar, &p_cerrar),
        c.batch_execute("COMMIT"),
    );
    match viaje2 {
        Ok((_, _, mv, _, _, _)) => {
            let id: i64 = mv.get("id");
            Ok(Salida::Hecho(json!({ "movementId": id, "qty": qty })))
        }
        Err(e) => {
            c.batch_execute("ROLLBACK").await?;
            Ok(Salida::CaminoNormal(format!("error: {e}")))
        }
    }
}

/// Modo "funcion": un solo viaje a wms_proto.mover().
async fn mover_funcion(
    c: &Client,
    q: &Consultas,
    p: &Peticion,
) -> Result<Salida, tokio_postgres::Error> {
    let llave = Uuid::new_v4().to_string();
    let params: Params = vec![
        &p.org,
        &p.actor_kind,
        &p.actor_id,
        &llave,
        &p.input,
        &p.scope_warehouses,
        &p.scope_owners,
    ];
    let r = c.query_one(&q.funcion, &params).await;
    match r {
        Ok(row) => {
            let out: Value = row.get(0);
            Ok(Salida::Hecho(out["result"].clone()))
        }
        // P0F01 = "usa el camino normal" (lo lanza la función); cualquier otro error también.
        Err(e) if e.code() == Some(&SqlState::from_code("P0F01")) => {
            let motivo = e
                .as_db_error()
                .map(|d| d.message().to_string())
                .unwrap_or_else(|| e.to_string());
            Ok(Salida::CaminoNormal(motivo))
        }
        Err(e) => Ok(Salida::CaminoNormal(format!("error: {e}"))),
    }
}

async fn mover(c: &Client, q: &Consultas, p: &Peticion) -> Result<Salida, tokio_postgres::Error> {
    if p.modo == "funcion" {
        mover_funcion(c, q, p).await
    } else {
        mover_cliente(c, q, p).await
    }
}

async fn conectar(url: &str) -> (Client, Consultas, i32) {
    let (client, conn) = tokio_postgres::connect(url, NoTls)
        .await
        .expect("no se pudo conectar a Postgres");
    tokio::spawn(async move {
        if let Err(e) = conn.await {
            eprintln!("conexión cerrada: {e}");
        }
    });
    let q = preparar(&client)
        .await
        .expect("no se pudieron preparar las consultas");
    let pid: i32 = client
        .query_one("SELECT pg_backend_pid()", &[])
        .await
        .unwrap()
        .get(0);
    (client, q, pid)
}

/// CPU (ms) de un proceso según /proc (utime + stime, 100 ticks por segundo).
fn cpu_ms(pid: &str) -> f64 {
    let Ok(stat) = std::fs::read_to_string(format!("/proc/{pid}/stat")) else {
        return 0.0;
    };
    let resto = &stat[stat.rfind(')').unwrap_or(0) + 2..];
    let f: Vec<&str> = resto.split(' ').collect();
    let ticks: f64 = f[11].parse::<f64>().unwrap_or(0.0) + f[12].parse::<f64>().unwrap_or(0.0);
    ticks * 10.0
}

async fn serve(url: &str) {
    let (c, q, _) = conectar(url).await;
    let mut lineas = BufReader::new(tokio::io::stdin()).lines();
    let mut out = tokio::io::stdout();
    while let Ok(Some(linea)) = lineas.next_line().await {
        let p: Peticion = serde_json::from_str(&linea).expect("petición inválida");
        let respuesta = match mover(&c, &q, &p).await {
            Ok(Salida::Hecho(r)) => json!({ "ok": r }),
            Ok(Salida::CaminoNormal(m)) => json!({ "caminoNormal": m }),
            Err(e) => json!({ "caminoNormal": format!("error: {e}") }),
        };
        out.write_all(format!("{respuesta}\n").as_bytes())
            .await
            .unwrap();
        out.flush().await.unwrap();
    }
}

/// Reparte los movimientos [desde, hasta) entre las conexiones y devuelve latencias y casos que no fueron rápidos.
async fn correr(
    conexiones: &[Arc<(Client, Consultas, i32)>],
    entradas: &Arc<Vec<Value>>,
    base: &Peticion,
    desde: usize,
    hasta: usize,
) -> (Vec<f64>, usize) {
    let siguiente = Arc::new(AtomicUsize::new(desde));
    let mut tareas = Vec::new();
    for con in conexiones {
        let (con, entradas, siguiente, mut p) = (
            con.clone(),
            entradas.clone(),
            siguiente.clone(),
            base.clone(),
        );
        tareas.push(tokio::spawn(async move {
            let mut lat = Vec::new();
            let mut normales = 0usize;
            loop {
                let k = siguiente.fetch_add(1, Ordering::Relaxed);
                if k >= hasta {
                    break;
                }
                p.input = entradas[k].clone();
                let t = Instant::now();
                if !matches!(mover(&con.0, &con.1, &p).await, Ok(Salida::Hecho(_))) {
                    normales += 1;
                }
                lat.push(t.elapsed().as_secs_f64() * 1000.0);
            }
            (lat, normales)
        }));
    }
    let mut lat = Vec::new();
    let mut normales = 0;
    for t in tareas {
        let (l, n) = t.await.unwrap();
        lat.extend(l);
        normales += n;
    }
    (lat, normales)
}

async fn bench(args: &[String]) {
    let [url, modo, archivo, conc, calentar, org, actor] = args else {
        panic!("uso: mover-rs bench URL MODO ARCHIVO CONCURRENCIA CALENTAR ORG ACTOR");
    };
    let conc: usize = conc.parse().unwrap();
    let calentar: usize = calentar.parse().unwrap();
    let entradas: Arc<Vec<Value>> =
        Arc::new(serde_json::from_str(&std::fs::read_to_string(archivo).unwrap()).unwrap());
    let base = Peticion {
        modo: modo.clone(),
        org: org.parse().unwrap(),
        actor_kind: "user".into(),
        actor_id: Some(actor.parse().unwrap()),
        input: Value::Null,
        scope_warehouses: None,
        scope_owners: None,
    };
    // Una conexión por "operador", ya con sus consultas preparadas.
    let mut conexiones = Vec::new();
    for _ in 0..conc {
        conexiones.push(Arc::new(conectar(url).await));
    }
    // Calentamiento (no se mide).
    correr(&conexiones, &entradas, &base, 0, calentar).await;
    let pids: Vec<String> = conexiones.iter().map(|c| c.2.to_string()).collect();
    let pg0: f64 = pids.iter().map(|p| cpu_ms(p)).sum();
    let yo0 = cpu_ms("self");
    let t0 = Instant::now();
    let (mut lat, normales) = correr(&conexiones, &entradas, &base, calentar, entradas.len()).await;
    let segundos = t0.elapsed().as_secs_f64();
    let pg = pids.iter().map(|p| cpu_ms(p)).sum::<f64>() - pg0;
    let yo = cpu_ms("self") - yo0;
    lat.sort_by(|a, b| a.partial_cmp(b).unwrap());
    let pct = |x: f64| lat[((lat.len() as f64 * x) as usize).min(lat.len() - 1)];
    println!(
        "{}",
        json!({
            "total": lat.len(), "caminoNormal": normales, "segundos": segundos,
            "mediana": pct(0.5), "p95": pct(0.95), "cpuClienteMs": yo, "cpuPostgresMs": pg
        })
    );
}

#[tokio::main]
async fn main() {
    let args: Vec<String> = std::env::args().collect();
    match args.get(1).map(String::as_str) {
        Some("serve") => serve(&args[2]).await,
        Some("bench") => bench(&args[2..]).await,
        _ => eprintln!(
            "uso: mover-rs serve URL | mover-rs bench URL MODO ARCHIVO CONCURRENCIA CALENTAR ORG ACTOR"
        ),
    }
}
