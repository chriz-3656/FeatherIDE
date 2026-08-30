pub mod bridge;
pub mod commands;
pub mod terminal;

use std::sync::{Arc, Mutex};
use terminal::pty::PtyState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(PtyState {
            writer: Arc::new(Mutex::new(None)),
        })
        .invoke_handler(tauri::generate_handler![
            commands::fs::read_directory_tree,
            commands::fs::read_file_content,
            commands::fs::write_file_content,
            commands::git::git_status,
            commands::git::git_stage_all,
            commands::git::git_commit,
            commands::git::git_push,
            commands::system::open_folder_dialog,
            bridge::antigravity::run_agent_bridge,
            terminal::pty::pty_spawn,
            terminal::pty::pty_write
        ])
        .run(tauri::generate_context!())
        .expect("error while running Feather IDE application");
}
