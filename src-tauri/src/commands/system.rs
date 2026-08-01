#[tauri::command]
pub fn open_folder_dialog() -> Result<Option<String>, String> {
    // Dialog wrapper command
    Ok(None)
}
