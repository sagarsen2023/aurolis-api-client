use std::collections::BTreeSet;
use std::path::Path;
use std::sync::Arc;

use serde::Serialize;
use tokio::sync::Mutex;

use crate::engines::http::{HttpSendParams, LoadedFile, PreparedBody};
use crate::engines::{engine_error, invalid};
use crate::outcome::AppResult;
use crate::paths::{AppPaths, resolve, write_atomic};

pub const MAX_UPLOAD_BYTES: u64 = 100 * 1024 * 1024;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PickedUpload {
    path: String,
    name: String,
    size: u64,
}

pub struct Uploads {
    paths: AppPaths,
    allowed: Mutex<Option<BTreeSet<String>>>,
}

fn key(path: &Path) -> String {
    let text = resolve(path).display().to_string();
    if cfg!(windows) {
        text.to_lowercase()
    } else {
        text
    }
}

fn file_name(path: &Path) -> String {
    path.file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_else(|| "file".to_string())
}

pub fn mime_for(name: &str) -> &'static str {
    let extension = name
        .rsplit_once('.')
        .map(|(_, extension)| extension.to_ascii_lowercase())
        .unwrap_or_default();
    match extension.as_str() {
        "json" => "application/json",
        "xml" => "application/xml",
        "pdf" => "application/pdf",
        "zip" => "application/zip",
        "gz" => "application/gzip",
        "csv" => "text/csv",
        "txt" | "log" | "md" => "text/plain",
        "html" | "htm" => "text/html",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "svg" => "image/svg+xml",
        "mp3" => "audio/mpeg",
        "mp4" => "video/mp4",
        _ => "application/octet-stream",
    }
}

impl Uploads {
    pub fn new(paths: AppPaths) -> Self {
        Self {
            paths,
            allowed: Mutex::new(None),
        }
    }

    fn file(&self) -> std::path::PathBuf {
        self.paths.user_data.join("uploads.json")
    }

    async fn with_allowed<T>(&self, use_set: impl FnOnce(&mut BTreeSet<String>) -> T) -> T {
        let mut guard = self.allowed.lock().await;
        if guard.is_none() {
            let loaded = tokio::fs::read_to_string(self.file())
                .await
                .ok()
                .and_then(|raw| serde_json::from_str::<BTreeSet<String>>(&raw).ok())
                .unwrap_or_default();
            *guard = Some(loaded);
        }
        use_set(guard.as_mut().expect("loaded"))
    }

    pub async fn allow(&self, path: &Path) -> AppResult<PickedUpload> {
        let metadata = tokio::fs::metadata(path).await?;
        if !metadata.is_file() {
            return Err(invalid("Choose a file."));
        }
        let snapshot = self
            .with_allowed(|set| {
                set.insert(key(path));
                set.clone()
            })
            .await;
        let text = serde_json::to_string_pretty(&snapshot)
            .map_err(|error| engine_error("unknown", error.to_string()))?;
        write_atomic(&self.file(), text.as_bytes()).await?;
        Ok(PickedUpload {
            path: resolve(path).display().to_string(),
            name: file_name(path),
            size: metadata.len(),
        })
    }

    pub async fn attach(&self, mut params: HttpSendParams) -> AppResult<HttpSendParams> {
        let PreparedBody::FormData { files, .. } = &params.body else {
            return Ok(params);
        };
        if files.is_empty() || matches!(params.method.as_str(), "GET" | "HEAD") {
            return Ok(params);
        }
        let mut total = 0u64;
        let mut loaded = Vec::with_capacity(files.len());
        for field in files {
            let path = Path::new(&field.path);
            let allowed = self.with_allowed(|set| set.contains(&key(path))).await;
            if !allowed {
                return Err(engine_error(
                    "file_not_chosen",
                    format!(
                        "Choose the file for “{}” again. Aurolis only sends files you picked on this computer.",
                        field.name
                    ),
                ));
            }
            let metadata = tokio::fs::metadata(path).await.map_err(|_| {
                engine_error(
                    "file_missing",
                    format!(
                        "The file for “{}” isn't there anymore: {}",
                        field.name, field.path
                    ),
                )
            })?;
            total += metadata.len();
            if !metadata.is_file() || total > MAX_UPLOAD_BYTES {
                return Err(invalid("Files can be up to 100 MB in total."));
            }
            let bytes = tokio::fs::read(path).await?;
            let name = file_name(path);
            loaded.push(LoadedFile {
                field: field.name.clone(),
                mime: mime_for(&name),
                file_name: name,
                bytes: Arc::new(bytes),
            });
        }
        params.files = loaded;
        Ok(params)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn guesses_common_types() {
        assert_eq!(mime_for("avatar.PNG"), "image/png");
        assert_eq!(mime_for("report.pdf"), "application/pdf");
        assert_eq!(mime_for("data"), "application/octet-stream");
    }
}
