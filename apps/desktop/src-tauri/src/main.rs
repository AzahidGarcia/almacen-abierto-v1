// App de escritorio de almacen-abierto (Tauri 2).
//
// Qué hace, a propósito poco:
//  - Abre la pantalla local de conexión (apps/desktop/ui), donde la persona
//    escribe la dirección de SU servidor una vez. Después la ventana carga
//    la PWA desde ese servidor: la interfaz y sus actualizaciones vienen del
//    servidor, igual que en el navegador, y la sesión (cookie) funciona igual.
//  - Arranque con el sistema (opcional, desde la pantalla de conexión).
//  - Una sola instancia: abrirla otra vez enfoca la ventana que ya está.
//
// Las páginas del servidor NO tienen acceso a funciones nativas: los permisos
// (capabilities/default.json) solo aplican a la pantalla local. Puentes a
// impresoras USB o escáneres por puerto serie se agregarían como comandos
// propios con permisos acotados (ver docs/adr/0009-rust-rutas-calientes.md (parte 2)).

// En Windows, sin ventana de consola en la versión final.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::Manager;
use tauri_plugin_autostart::MacosLauncher;

fn main() {
    tauri::Builder::default()
        // Si la app ya está abierta, se enfoca esa ventana en vez de abrir otra.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(ventana) = app.get_webview_window("main") {
                let _ = ventana.unminimize();
                let _ = ventana.set_focus();
            }
        }))
        // Abrir al iniciar sesión (la persona lo activa en la pantalla de conexión).
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            None,
        ))
        .run(tauri::generate_context!())
        .expect("no se pudo iniciar la app de escritorio");
}
