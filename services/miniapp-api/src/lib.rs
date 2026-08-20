//! Mini Program HTTP adapter for the shared outline core.

pub mod api;
pub mod config;
pub mod document;
pub mod error;
pub mod storage;

use std::sync::Arc;

use anyhow::Result;
use axum::Router;

use crate::config::Config;
use crate::storage::DocumentStore;

pub async fn build_app(config: &Config) -> Result<(Router, Arc<DocumentStore>)> {
    let store =
        Arc::new(DocumentStore::new(config.storage_dir.clone(), config.document_ttl).await?);
    let router = api::router(store.clone(), config.max_upload_bytes);
    Ok((router, store))
}
