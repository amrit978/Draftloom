mod ai;
mod git;
mod index;
mod keychain;
mod security;
mod storage;

use serde::Serialize;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::State;

struct AppWorkspace {
    root: Mutex<PathBuf>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SaveResponse {
    ok: bool,
    conflict: bool,
    disk_hash: Option<String>,
    document: Option<storage::WorkspaceDocument>,
    message: Option<String>,
}

#[tauri::command]
fn get_workspace_path(state: State<AppWorkspace>) -> Result<String, String> {
    let root = state.root.lock().map_err(|e| e.to_string())?;
    Ok(root.to_string_lossy().to_string())
}

#[tauri::command]
fn save_document(
    state: State<AppWorkspace>,
    doc: storage::WorkspaceDocument,
    expected_hash: String,
    force_overwrite: bool,
) -> Result<SaveResponse, String> {
    let root = state.root.lock().map_err(|e| e.to_string())?;
    let (ok, disk_hash, updated) =
        storage::save_document_bundle(&root, &doc, &expected_hash, force_overwrite)?;
    Ok(SaveResponse {
        ok,
        conflict: !ok && disk_hash.is_some(),
        disk_hash,
        document: if ok { Some(updated) } else { None },
        message: if ok {
            None
        } else {
            Some("This file changed on disk since you last read it.".into())
        },
    })
}

#[tauri::command]
fn search_workspace(
    state: State<AppWorkspace>,
    query: String,
) -> Result<Vec<index::SearchHit>, String> {
    let root = state.root.lock().map_err(|e| e.to_string())?;
    let conn = index::init_index_db(&root.join(".draftloom").join("index.db"))?;
    index::search_fts(&conn, &query)
}

#[tauri::command]
fn git_status(state: State<AppWorkspace>) -> Result<git::GitStatusResult, String> {
    let root = state.root.lock().map_err(|e| e.to_string())?;
    Ok(git::git_status(&root))
}

#[tauri::command]
fn git_diff(state: State<AppWorkspace>, path: Option<String>) -> Result<String, String> {
    let root = state.root.lock().map_err(|e| e.to_string())?;
    Ok(git::git_diff(&root, path.as_deref()))
}

#[tauri::command]
fn git_commit(state: State<AppWorkspace>, message: String) -> Result<serde_json::Value, String> {
    let root = state.root.lock().map_err(|e| e.to_string())?;
    match git::git_commit(&root, &message) {
        Ok(out) => Ok(serde_json::json!({ "ok": true, "message": out })),
        Err(err) => Ok(serde_json::json!({ "ok": false, "message": err })),
    }
}

#[tauri::command]
fn git_pull(state: State<AppWorkspace>) -> Result<serde_json::Value, String> {
    let root = state.root.lock().map_err(|e| e.to_string())?;
    let (msg, has_conflicts) = git::git_pull(&root)?;
    Ok(serde_json::json!({ "ok": !has_conflicts, "message": msg, "hasConflicts": has_conflicts }))
}

#[tauri::command]
fn git_push(state: State<AppWorkspace>) -> Result<serde_json::Value, String> {
    let root = state.root.lock().map_err(|e| e.to_string())?;
    match git::git_push(&root) {
        Ok(out) => Ok(serde_json::json!({ "ok": true, "message": out })),
        Err(err) => Ok(serde_json::json!({ "ok": false, "message": err })),
    }
}

#[tauri::command]
fn keychain_status(provider: String) -> serde_json::Value {
    serde_json::json!({ "hasKey": keychain::has_key(&provider) })
}

#[tauri::command]
fn keychain_set(provider: String, api_key: String) -> Result<(), String> {
    keychain::set_key(&provider, &api_key)
}

#[tauri::command]
fn keychain_delete(provider: String) -> Result<(), String> {
    keychain::delete_key(&provider)
}

#[tauri::command]
async fn ai_complete(req: ai::AiRequest) -> Result<ai::AiResponse, String> {
    ai::complete(req).await
}

pub fn run() {
    let default_root = std::env::current_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
        .join("DraftloomWorkspace");

    tauri::Builder::default()
        .manage(AppWorkspace {
            root: Mutex::new(default_root),
        })
        .invoke_handler(tauri::generate_handler![
            get_workspace_path,
            save_document,
            search_workspace,
            git_status,
            git_diff,
            git_commit,
            git_pull,
            git_push,
            keychain_status,
            keychain_set,
            keychain_delete,
            ai_complete,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Draftloom");
}
