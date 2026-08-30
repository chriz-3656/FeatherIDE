use serde::{Deserialize, Serialize};
use std::process::Command;

#[derive(Debug, Serialize, Deserialize)]
pub struct GitStatusResult {
    pub branch: String,
    pub staged: Vec<String>,
    pub unstaged: Vec<String>,
}

#[tauri::command]
pub fn git_status(cwd: Option<String>) -> Result<GitStatusResult, String> {
    let work_dir = cwd.unwrap_or_else(|| ".".to_string());

    let output = Command::new("git")
        .args(["status", "--porcelain", "-b"])
        .current_dir(&work_dir)
        .output()
        .map_err(|e| e.to_string())?;

    let stdout = String::from_utf8_lossy(&output.stdout);
    let mut branch = "main".to_string();
    let mut staged = Vec::new();
    let mut unstaged = Vec::new();

    for line in stdout.lines() {
        if line.starts_with("##") {
            branch = line
                .trim_start_matches("## ")
                .split("...")
                .next()
                .unwrap_or("main")
                .trim()
                .to_string();
        } else if line.len() >= 3 {
            let status_code = &line[0..2];
            let file_path = line[3..].to_string();
            let index_status = status_code.chars().next().unwrap_or(' ');
            let worktree_status = status_code.chars().nth(1).unwrap_or(' ');

            if index_status != ' ' && index_status != '?' {
                staged.push(file_path.clone());
            }
            if worktree_status != ' ' && worktree_status != '?' {
                unstaged.push(file_path);
            }
        }
    }

    Ok(GitStatusResult {
        branch,
        staged,
        unstaged,
    })
}

#[tauri::command]
pub fn git_stage_all(cwd: Option<String>) -> Result<(), String> {
    let work_dir = cwd.unwrap_or_else(|| ".".to_string());
    Command::new("git")
        .args(["add", "-A"])
        .current_dir(&work_dir)
        .output()
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn git_commit(message: String, cwd: Option<String>) -> Result<(), String> {
    let work_dir = cwd.unwrap_or_else(|| ".".to_string());
    let output = Command::new("git")
        .args(["commit", "-m", &message])
        .current_dir(&work_dir)
        .output()
        .map_err(|e| e.to_string())?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("Commit failed: {}", stderr));
    }
    Ok(())
}

#[tauri::command]
pub fn git_push(cwd: Option<String>) -> Result<(), String> {
    let work_dir = cwd.unwrap_or_else(|| ".".to_string());
    let output = Command::new("git")
        .args(["push"])
        .current_dir(&work_dir)
        .output()
        .map_err(|e| e.to_string())?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("Push failed: {}", stderr));
    }
    Ok(())
}
