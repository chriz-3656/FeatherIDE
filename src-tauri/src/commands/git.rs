use serde::{Deserialize, Serialize};
use std::process::Command;

#[derive(Debug, Serialize, Deserialize)]
pub struct GitStatusResult {
    pub branch: String,
    pub staged: Vec<String>,
    pub unstaged: Vec<String>,
}

#[tauri::command]
pub fn git_status(cwd: String) -> Result<GitStatusResult, String> {
    let output = Command::new("git")
        .args(["status", "--porcelain", "-b"])
        .current_dir(&cwd)
        .output()
        .map_err(|e| e.to_string())?;

    let stdout = String::from_utf8_lossy(&output.stdout);
    let mut branch = "main".to_string();
    let mut staged = Vec::new();
    let mut unstaged = Vec::new();

    for line in stdout.lines() {
        if line.starts_with("##") {
            branch = line.trim_start_matches("##").split("...").next().unwrap_or("main").trim().to_string();
        } else if line.len() >= 3 {
            let status_code = &line[0..2];
            let file_path = line[3..].to_string();
            if status_code.starts_with('M') || status_code.starts_with('A') {
                staged.push(file_path);
            } else {
                unstaged.push(file_path);
            }
        }
    }

    Ok(GitStatusResult { branch, staged, unstaged })
}
