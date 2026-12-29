use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::path::Path;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchHit {
    pub document_id: String,
    pub title: String,
    pub snippet: String,
    pub match_source: String,
}

pub fn init_index_db(db_path: &Path) -> Result<Connection, String> {
    if let Some(parent) = db_path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;
    conn.execute_batch(
        "CREATE VIRTUAL TABLE IF NOT EXISTS docs_fts USING fts5(
            document_id UNINDEXED,
            title,
            doc_text,
            diagram_text,
            tags
        );
        CREATE TABLE IF NOT EXISTS folders (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            parent_id TEXT,
            color TEXT NOT NULL,
            created_at TEXT NOT NULL
        );",
    )
    .map_err(|e| e.to_string())?;
    Ok(conn)
}

pub fn upsert_index_entry(
    conn: &Connection,
    document_id: &str,
    title: &str,
    doc_text: &str,
    diagram_text: &str,
    tags: &str,
) -> Result<(), String> {
    conn.execute(
        "DELETE FROM docs_fts WHERE document_id = ?1",
        params![document_id],
    )
    .map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO docs_fts (document_id, title, doc_text, diagram_text, tags)
         VALUES (?1, ?2, ?3, ?4, ?5)",
        params![document_id, title, doc_text, diagram_text, tags],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn search_fts(conn: &Connection, query: &str) -> Result<Vec<SearchHit>, String> {
    let trimmed = query.trim();
    if trimmed.is_empty() {
        return Ok(vec![]);
    }
    let fts_query = format!("\"{}\"*", trimmed.replace('"', ""));
    let mut stmt = conn
        .prepare(
            "SELECT document_id, title, snippet(docs_fts, 2, '[', ']', '...', 12)
             FROM docs_fts WHERE docs_fts MATCH ?1 LIMIT 50",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![fts_query], |row| {
            Ok(SearchHit {
                document_id: row.get(0)?,
                title: row.get(1)?,
                snippet: row.get(2)?,
                match_source: "doc".into(),
            })
        })
        .map_err(|e| e.to_string())?;
    let mut hits = Vec::new();
    for r in rows {
        hits.push(r.map_err(|e| e.to_string())?);
    }
    Ok(hits)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fts5_indexes_and_finds_document() {
        let tmp = tempfile::tempdir().unwrap();
        let conn = init_index_db(&tmp.path().join("index.db")).unwrap();
        upsert_index_entry(
            &conn,
            "doc-1",
            "Order Architecture",
            "Uses SQS queues and outbox pattern",
            "CloudFront Lambda RDS",
            "aws orders",
        )
        .unwrap();
        let hits = search_fts(&conn, "outbox").unwrap();
        assert_eq!(hits.len(), 1);
        assert_eq!(hits[0].document_id, "doc-1");
    }
}
