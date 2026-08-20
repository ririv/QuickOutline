use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::{Duration, Instant};

use anyhow::{Context, Result};
use tokio::sync::RwLock;
use uuid::Uuid;

use crate::document::{DocumentRecord, DocumentState, ProcessingDocument, ReadyDocument};
use crate::error::ApiError;

pub struct DocumentStore {
    root: PathBuf,
    ttl: Duration,
    records: RwLock<HashMap<Uuid, DocumentRecord>>,
}

impl DocumentStore {
    pub async fn new(root: PathBuf, ttl: Duration) -> Result<Self> {
        tokio::fs::create_dir_all(&root)
            .await
            .with_context(|| format!("无法创建文档目录 {}", root.display()))?;
        Ok(Self {
            root,
            ttl,
            records: RwLock::new(HashMap::new()),
        })
    }

    pub async fn insert(&self, page_count: u32, pdf: &[u8]) -> Result<Uuid> {
        let id = Uuid::new_v4();
        let document_dir = self.root.join(id.to_string());
        tokio::fs::create_dir(&document_dir).await?;
        let input_path = document_dir.join("input.pdf");
        if let Err(write_error) = tokio::fs::write(&input_path, pdf).await {
            match tokio::fs::remove_dir(&document_dir).await {
                Ok(()) => return Err(write_error.into()),
                Err(cleanup_error) => {
                    return Err(anyhow::anyhow!(
                        "写入上传文件失败: {write_error}; 清理目录失败: {cleanup_error}"
                    ));
                }
            }
        }

        self.records.write().await.insert(
            id,
            DocumentRecord {
                id,
                page_count,
                input_path,
                created_at: Instant::now(),
                state: DocumentState::Uploaded,
            },
        );
        Ok(id)
    }

    pub async fn begin_processing(&self, id: Uuid) -> Result<ProcessingDocument, ApiError> {
        let mut records = self.records.write().await;
        let record = records.get_mut(&id).ok_or(ApiError::NotFound)?;
        if matches!(record.state, DocumentState::Processing) {
            return Err(ApiError::Conflict("文档正在处理中".to_string()));
        }

        record.state = DocumentState::Processing;
        Ok(ProcessingDocument {
            id: record.id,
            page_count: record.page_count,
            input_path: record.input_path.clone(),
            output_path: self.root.join(id.to_string()).join("output.pdf"),
        })
    }

    pub async fn complete(&self, id: Uuid, output_path: PathBuf) -> Result<(), ApiError> {
        let mut records = self.records.write().await;
        let record = records.get_mut(&id).ok_or(ApiError::NotFound)?;
        record.state = DocumentState::Ready { output_path };
        Ok(())
    }

    pub async fn fail(&self, id: Uuid, message: String) -> Result<(), ApiError> {
        let mut records = self.records.write().await;
        let record = records.get_mut(&id).ok_or(ApiError::NotFound)?;
        record.state = DocumentState::Failed { message };
        Ok(())
    }

    pub async fn ready(&self, id: Uuid) -> Result<ReadyDocument, ApiError> {
        let records = self.records.read().await;
        let record = records.get(&id).ok_or(ApiError::NotFound)?;
        match &record.state {
            DocumentState::Ready { output_path } => Ok(ReadyDocument {
                output_path: output_path.clone(),
            }),
            DocumentState::Uploaded => Err(ApiError::Conflict("文档尚未生成".to_string())),
            DocumentState::Processing => Err(ApiError::Conflict("文档正在处理中".to_string())),
            DocumentState::Failed { message } => Err(ApiError::Conflict(message.clone())),
        }
    }

    pub fn spawn_cleanup_task(self: Arc<Self>) {
        tokio::spawn(async move {
            let interval_duration = self.ttl.min(Duration::from_secs(600));
            let mut interval = tokio::time::interval(interval_duration);
            loop {
                interval.tick().await;
                if let Err(error) = self.cleanup_expired().await {
                    tracing::error!(error = %error, "清理过期文档失败");
                }
            }
        });
    }

    async fn cleanup_expired(&self) -> Result<()> {
        let now = Instant::now();
        let expired = {
            let records = self.records.read().await;
            records
                .iter()
                .filter(|(_, record)| {
                    !matches!(record.state, DocumentState::Processing)
                        && now.duration_since(record.created_at) >= self.ttl
                })
                .map(|(id, _)| *id)
                .collect::<Vec<_>>()
        };

        let paths = {
            let mut records = self.records.write().await;
            expired
                .into_iter()
                .map(|id| {
                    records.remove(&id);
                    self.root.join(id.to_string())
                })
                .collect::<Vec<_>>()
        };
        for path in paths {
            match tokio::fs::remove_dir_all(&path).await {
                Ok(()) => {}
                Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
                Err(error) => return Err(error.into()),
            }
        }
        Ok(())
    }
}
