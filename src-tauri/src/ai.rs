use serde::{Deserialize, Serialize};
use serde_json::json;

use crate::keychain;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiRequest {
    pub provider: String,
    pub model: String,
    pub endpoint: Option<String>,
    pub system_prompt: String,
    pub user_prompt: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AiResponse {
    pub text: String,
    pub provider: String,
    pub model: String,
}

pub async fn complete(req: AiRequest) -> Result<AiResponse, String> {
    let client = reqwest::Client::new();
    let text = match req.provider.as_str() {
        "ollama" => {
            let base = req
                .endpoint
                .as_deref()
                .unwrap_or("http://127.0.0.1:11434")
                .trim_end_matches('/');
            let resp = client
                .post(format!("{base}/api/chat"))
                .json(&json!({
                    "model": req.model,
                    "stream": false,
                    "messages": [
                        { "role": "system", "content": req.system_prompt },
                        { "role": "user", "content": req.user_prompt }
                    ]
                }))
                .send()
                .await
                .map_err(|e| e.to_string())?;
            let body: serde_json::Value = resp.json().await.map_err(|e| e.to_string())?;
            body["message"]["content"].as_str().unwrap_or("").to_string()
        }
        "openai" => {
            let key = keychain::get_key("openai")?;
            let resp = client
                .post("https://api.openai.com/v1/chat/completions")
                .bearer_auth(key)
                .json(&json!({
                    "model": req.model,
                    "messages": [
                        { "role": "system", "content": req.system_prompt },
                        { "role": "user", "content": req.user_prompt }
                    ]
                }))
                .send()
                .await
                .map_err(|e| e.to_string())?;
            let body: serde_json::Value = resp.json().await.map_err(|e| e.to_string())?;
            body["choices"][0]["message"]["content"]
                .as_str()
                .unwrap_or("")
                .to_string()
        }
        "anthropic" => {
            let key = keychain::get_key("anthropic")?;
            let resp = client
                .post("https://api.anthropic.com/v1/messages")
                .header("x-api-key", key)
                .header("anthropic-version", "2023-06-01")
                .json(&json!({
                    "model": req.model,
                    "max_tokens": 2048,
                    "system": req.system_prompt,
                    "messages": [{ "role": "user", "content": req.user_prompt }]
                }))
                .send()
                .await
                .map_err(|e| e.to_string())?;
            let body: serde_json::Value = resp.json().await.map_err(|e| e.to_string())?;
            body["content"][0]["text"].as_str().unwrap_or("").to_string()
        }
        "gemini" => {
            let key = keychain::get_key("gemini")?;
            let url = format!(
                "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent?key={}",
                req.model, key
            );
            let resp = client
                .post(url)
                .json(&json!({
                    "systemInstruction": { "parts": [{ "text": req.system_prompt }] },
                    "contents": [{ "parts": [{ "text": req.user_prompt }] }]
                }))
                .send()
                .await
                .map_err(|e| e.to_string())?;
            let body: serde_json::Value = resp.json().await.map_err(|e| e.to_string())?;
            body["candidates"][0]["content"]["parts"][0]["text"]
                .as_str()
                .unwrap_or("")
                .to_string()
        }
        other => return Err(format!("Unsupported AI provider: {other}")),
    };

    Ok(AiResponse {
        text,
        provider: req.provider,
        model: req.model,
    })
}
