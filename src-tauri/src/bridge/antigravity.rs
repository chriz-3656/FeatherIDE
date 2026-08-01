use serde::{Deserialize, Serialize};
use std::process::Stdio;
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Command;
use tauri::Emitter;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AgentStreamPayload {
    pub data: String,
}

#[tauri::command]
pub async fn run_agent_bridge<R: tauri::Runtime>(
    app_handle: tauri::AppHandle<R>,
    prompt: String,
    cli_path: String,
) -> Result<String, String> {
    let executable = if cli_path.is_empty() { "agy".to_string() } else { cli_path };

    let mut child = Command::new(&executable)
        .arg("--prompt")
        .arg(&prompt)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Failed to launch Antigravity CLI (executable: '{}'): {}", executable, e))?;

    let stdout = child.stdout.take().ok_or("Failed to capture stdout")?;
    let mut reader = BufReader::new(stdout).lines();
    let mut full_output = String::new();

    while let Ok(Some(line)) = reader.next_line().await {
        full_output.push_str(&line);
        full_output.push('\n');

        let _ = app_handle.emit(
            "agent-stream",
            AgentStreamPayload {
                data: format!("{}\n", line),
            },
        );
    }

    let status = child.wait().await.map_err(|e| e.to_string())?;
    if !status.success() {
        return Err(format!("Antigravity CLI process exited with status: {}", status));
    }

    Ok(full_output)
}
