use std::path::{Component, Path, PathBuf};

/// Rejects path traversal components (`..`, absolute prefixes, drive letters)
/// and guarantees the resolved path stays inside `root`.
pub fn safe_join(root: &Path, relative: &str) -> Result<PathBuf, String> {
    if relative.is_empty() || relative.contains('\0') {
        return Err("Invalid empty or NUL path".into());
    }
    let rel_path = Path::new(relative);
    let mut out = root.to_path_buf();
    for comp in rel_path.components() {
        match comp {
            Component::Normal(seg) => out.push(seg),
            Component::CurDir => {}
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                return Err(format!("Rejected unsafe path segment in '{relative}'"));
            }
        }
    }
    if !out.starts_with(root) {
        return Err("Resolved path escaped workspace root".into());
    }
    Ok(out)
}

pub fn sanitize_slug(raw: &str) -> String {
    let mut s = String::new();
    for ch in raw.chars() {
        if ch.is_ascii_alphanumeric() || ch == '_' || ch == '-' {
            s.push(ch);
        } else if ch.is_whitespace() && !s.ends_with('-') {
            s.push('-');
        }
    }
    let trimmed = s.trim_matches('-').to_string();
    if trimmed.is_empty() {
        "Untitled".into()
    } else {
        trimmed.chars().take(64).collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_traversal_attempts() {
        let root = Path::new("/tmp/ws");
        assert!(safe_join(root, "../secret").is_err());
        assert!(safe_join(root, "/etc/passwd").is_err());
        assert!(safe_join(root, "valid/file.dloom/doc.md").is_ok());
    }

    #[test]
    fn sanitizes_slugs() {
        assert_eq!(sanitize_slug("My Spec / v2!"), "My-Spec-v2");
        assert_eq!(sanitize_slug("..."), "Untitled");
    }
}
