use keyring::Entry;

const SERVICE: &str = "org.draftloom.desktop";

pub fn has_key(provider: &str) -> bool {
    if provider == "ollama" {
        return true;
    }
    Entry::new(SERVICE, provider)
        .and_then(|e| e.get_password())
        .map(|k| !k.is_empty())
        .unwrap_or(false)
}

pub fn set_key(provider: &str, secret: &str) -> Result<(), String> {
    let entry = Entry::new(SERVICE, provider).map_err(|e| e.to_string())?;
    entry.set_password(secret).map_err(|e| e.to_string())
}

pub fn get_key(provider: &str) -> Result<String, String> {
    let entry = Entry::new(SERVICE, provider).map_err(|e| e.to_string())?;
    entry.get_password().map_err(|e| e.to_string())
}

pub fn delete_key(provider: &str) -> Result<(), String> {
    let entry = Entry::new(SERVICE, provider).map_err(|e| e.to_string())?;
    entry.delete_credential().map_err(|e| e.to_string())
}
