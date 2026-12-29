use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::fs;
use std::path::{Path, PathBuf};

use crate::security::{safe_join, sanitize_slug};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DocumentMeta {
    pub schema_version: u32,
    pub id: String,
    pub slug: String,
    pub title: String,
    pub folder_id: Option<String>,
    pub starred: bool,
    pub is_template: bool,
    pub trashed: bool,
    pub trashed_at: Option<String>,
    pub tags: Vec<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiagramFile {
    pub id: String,
    pub name: String,
    pub dsl: String,
    pub layout: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceDocument {
    pub meta: DocumentMeta,
    pub doc_md: String,
    pub diagrams: Vec<DiagramFile>,
    pub assets: Vec<serde_json::Value>,
    pub content_hash: String,
}

/// Atomic file write using temp file in same directory + sync + rename.
pub fn write_atomic(path: &Path, content: &[u8]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed creating dir: {e}"))?;
    }
    let tmp = path.with_extension(format!(
        "tmp.{}",
        uuid::Uuid::new_v4().simple()
    ));
    fs::write(&tmp, content).map_err(|e| format!("Failed writing temp file: {e}"))?;
    if let Ok(file) = fs::File::open(&tmp) {
        let _ = file.sync_all();
    }
    fs::rename(&tmp, path).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        format!("Atomic rename failed: {e}")
    })
}

pub fn sha256_hex(bytes: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(bytes);
    hex::encode(hasher.finalize())
}

pub fn doc_dir(workspace_root: &Path, slug: &str) -> Result<PathBuf, String> {
    let safe = sanitize_slug(slug);
    safe_join(workspace_root, &format!("{safe}.dloom"))
}

pub fn save_document_bundle(
    workspace_root: &Path,
    doc: &WorkspaceDocument,
    expected_hash: &str,
    force_overwrite: bool,
) -> Result<(bool, Option<String>, WorkspaceDocument), String> {
    let dir = doc_dir(workspace_root, &doc.meta.slug)?;
    let meta_path = dir.join("meta.json");

    if meta_path.exists() && !force_overwrite {
        let disk_bytes = fs::read(&meta_path).map_err(|e| e.to_string())?;
        let disk_hash = sha256_hex(&disk_bytes);
        if !expected_hash.is_empty() && disk_hash != expected_hash {
            return Ok((false, Some(disk_hash), doc.clone()));
        }
    }

    fs::create_dir_all(dir.join("diagrams")).map_err(|e| e.to_string())?;
    fs::create_dir_all(dir.join("assets")).map_err(|e| e.to_string())?;

    write_atomic(&dir.join("doc.md"), doc.doc_md.as_bytes())?;
    for diag in &doc.diagrams {
        let diag_id = sanitize_slug(&diag.id);
        write_atomic(
            &dir.join("diagrams").join(format!("{diag_id}.dsl")),
            diag.dsl.as_bytes(),
        )?;
        let layout_bytes = serde_json::to_vec_pretty(&diag.layout).map_err(|e| e.to_string())?;
        write_atomic(
            &dir.join("diagrams").join(format!("{diag_id}.layout.json")),
            &layout_bytes,
        )?;
    }

    let meta_bytes = serde_json::to_vec_pretty(&doc.meta).map_err(|e| e.to_string())?;
    let new_hash = sha256_hex(&meta_bytes);
    write_atomic(&meta_path, &meta_bytes)?;

    let mut updated = doc.clone();
    updated.content_hash = new_hash;
    Ok((true, None, updated))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn atomic_write_and_conflict_detection() {
        let tmp = tempfile::tempdir().unwrap();
        let meta = DocumentMeta {
            schema_version: 1,
            id: "doc-1".into(),
            slug: "alpha".into(),
            title: "Alpha".into(),
            folder_id: None,
            starred: false,
            is_template: false,
            trashed: false,
            trashed_at: None,
            tags: vec![],
            created_at: "2026-12-30T00:00:00Z".into(),
            updated_at: "2026-12-30T00:00:00Z".into(),
        };
        let doc = WorkspaceDocument {
            meta,
            doc_md: "# Alpha".into(),
            diagrams: vec![],
            assets: vec![],
            content_hash: String::new(),
        };
        let (ok, _, saved) = save_document_bundle(tmp.path(), &doc, "", true).unwrap();
        assert!(ok);
        // Simulate stale hash -> refused!
        let (ok2, disk_hash, _) =
            save_document_bundle(tmp.path(), &saved, "stale-hash", false).unwrap();
        assert!(!ok2);
        assert_eq!(disk_hash, Some(saved.content_hash));
    }
}
