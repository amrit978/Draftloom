use serde::{Deserialize, Serialize};
use std::path::Path;
use std::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GitStatusEntry {
    pub path: String,
    pub status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GitStatusResult {
    pub is_repo: bool,
    pub branch: String,
    pub ahead: u32,
    pub behind: u32,
    pub files: Vec<GitStatusEntry>,
    pub has_conflicts: bool,
    pub message: Option<String>,
}

fn run_git(root: &Path, args: &[&str]) -> Result<String, String> {
    // Safety invariant: never allow force push flags anywhere
    if args.iter().any(|a| *a == "--force" || *a == "-f" || *a == "--force-with-lease") {
        return Err("Force push is permanently disabled in Draftloom.".into());
    }
    let output = Command::new("git")
        .current_dir(root)
        .args(args)
        .output()
        .map_err(|e| format!("Failed invoking git: {e}"))?;
    if output.status.success() {
        Ok(String::from_utf8_lossy(&output.stdout).to_string())
    } else {
        Err(String::from_utf8_lossy(&output.stderr).to_string())
    }
}

pub fn git_status(root: &Path) -> GitStatusResult {
    let branch = run_git(root, &["rev-parse", "--abbrev-ref", "HEAD"])
        .map(|s| s.trim().to_string())
        .unwrap_or_default();
    if branch.is_empty() {
        return GitStatusResult {
            is_repo: false,
            branch: String::new(),
            ahead: 0,
            behind: 0,
            files: vec![],
            has_conflicts: false,
            message: Some("Selected workspace folder is not a Git repository.".into()),
        };
    }
    let porcelain = run_git(root, &["status", "--porcelain"]).unwrap_or_default();
    let mut files = Vec::new();
    let mut has_conflicts = false;
    for line in porcelain.lines() {
        if line.len() < 4 {
            continue;
        }
        let code = &line[..2];
        let path = line[3..].trim().to_string();
        let status = if code.contains('U') || code == "AA" || code == "DD" {
            has_conflicts = true;
            "conflict"
        } else if code.contains('?') {
            "untracked"
        } else if code.contains('D') {
            "deleted"
        } else if code.contains('A') {
            "added"
        } else {
            "modified"
        };
        files.push(GitStatusEntry {
            path,
            status: status.into(),
        });
    }
    GitStatusResult {
        is_repo: true,
        branch,
        ahead: 0,
        behind: 0,
        files,
        has_conflicts,
        message: None,
    }
}

pub fn git_diff(root: &Path, path: Option<&str>) -> String {
    match path {
        Some(p) => run_git(root, &["diff", "--", p]).unwrap_or_default(),
        None => run_git(root, &["diff"]).unwrap_or_default(),
    }
}

pub fn git_commit(root: &Path, message: &str) -> Result<String, String> {
    if message.trim().is_empty() {
        return Err("Commit message cannot be empty.".into());
    }
    run_git(root, &["add", "-A"])?;
    run_git(root, &["commit", "-m", message.trim()])
}

pub fn git_pull(root: &Path) -> Result<(String, bool), String> {
    match run_git(root, &["pull", "--ff-only"]) {
        Ok(out) => Ok((out, false)),
        Err(err) => Ok((err.clone(), err.to_lowercase().contains("conflict"))),
    }
}

pub fn git_push(root: &Path) -> Result<String, String> {
    run_git(root, &["push"])
}
