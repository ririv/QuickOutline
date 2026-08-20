use std::collections::HashSet;
use std::sync::Arc;

use anyhow::Context;
use axum::body::Body;
use axum::extract::{DefaultBodyLimit, Multipart, Path, State};
use axum::http::header::{CONTENT_DISPOSITION, CONTENT_TYPE};
use axum::http::{HeaderValue, Response};
use axum::routing::{get, post, put};
use axum::{Json, Router};
use outline_core::pdf_outline::io::{get_outline_from_bytes, set_outline_on_bytes};
use outline_core::pdf_outline::model::{Bookmark, ViewScaleType};
use serde::{Deserialize, Serialize};
use tower_http::trace::TraceLayer;
use uuid::Uuid;

use crate::error::ApiError;
use crate::storage::DocumentStore;

#[derive(Clone)]
struct AppState {
    store: Arc<DocumentStore>,
    max_upload_bytes: usize,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct UploadResponse {
    document_id: Uuid,
    file_name: String,
    page_count: u32,
    outline: Bookmark,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct WriteOutlineRequest {
    outline: Bookmark,
    offset: i32,
    view_mode: ViewScaleType,
}

#[derive(Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
enum WriteOutlineResponse {
    Ready {
        #[serde(rename = "documentId")]
        document_id: Uuid,
        #[serde(rename = "downloadPath")]
        download_path: String,
    },
}

pub fn router(store: Arc<DocumentStore>, max_upload_bytes: usize) -> Router {
    let state = AppState {
        store,
        max_upload_bytes,
    };
    Router::new()
        .route("/health", get(health))
        .route("/api/documents", post(upload_document))
        .route("/api/documents/{id}/outline", put(write_document_outline))
        .route("/api/documents/{id}/download", get(download_document))
        .layer(DefaultBodyLimit::max(
            max_upload_bytes.saturating_add(1024 * 1024),
        ))
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}

async fn health() -> &'static str {
    "ok"
}

async fn upload_document(
    State(state): State<AppState>,
    mut multipart: Multipart,
) -> Result<Json<UploadResponse>, ApiError> {
    let mut upload = None;
    while let Some(field) = multipart
        .next_field()
        .await
        .map_err(|error| ApiError::BadRequest(format!("上传内容无效: {error}")))?
    {
        if field.name() != Some("file") {
            continue;
        }
        let raw_file_name = field
            .file_name()
            .ok_or_else(|| ApiError::BadRequest("上传文件缺少文件名".to_string()))?;
        let file_name = sanitize_file_name(raw_file_name)?;
        let bytes = field
            .bytes()
            .await
            .map_err(|error| ApiError::BadRequest(format!("无法读取上传文件: {error}")))?;
        if bytes.len() > state.max_upload_bytes {
            return Err(ApiError::PayloadTooLarge);
        }
        upload = Some((file_name, bytes.to_vec()));
        break;
    }

    let (file_name, pdf) =
        upload.ok_or_else(|| ApiError::BadRequest("缺少 file 字段".to_string()))?;
    if !pdf.starts_with(b"%PDF-") {
        return Err(ApiError::BadRequest("上传文件不是 PDF".to_string()));
    }

    let (pdf, parsed) = tokio::task::spawn_blocking(move || {
        get_outline_from_bytes(&pdf, 0).map(|parsed| (pdf, parsed))
    })
    .await
    .context("PDF 解析任务异常")?
    .map_err(|error| ApiError::BadRequest(format!("PDF 无法解析: {error}")))?;
    let document_id = state.store.insert(parsed.page_count, &pdf).await?;

    Ok(Json(UploadResponse {
        document_id,
        file_name,
        page_count: parsed.page_count,
        outline: parsed.outline,
    }))
}

async fn write_document_outline(
    State(state): State<AppState>,
    Path(id): Path<Uuid>,
    Json(request): Json<WriteOutlineRequest>,
) -> Result<Json<WriteOutlineResponse>, ApiError> {
    let document = state.store.begin_processing(id).await?;
    let output_path = document.output_path.clone();
    if let Err(error) = process_outline(&document, request).await {
        state.store.fail(id, error.client_message()).await?;
        return Err(error);
    }
    state.store.complete(document.id, output_path).await?;

    Ok(Json(WriteOutlineResponse::Ready {
        document_id: id,
        download_path: format!("/api/documents/{id}/download"),
    }))
}

async fn process_outline(
    document: &crate::document::ProcessingDocument,
    request: WriteOutlineRequest,
) -> Result<(), ApiError> {
    validate_outline(&request.outline, document.page_count).map_err(ApiError::BadRequest)?;
    let input = tokio::fs::read(&document.input_path).await?;
    let outline = request.outline;
    let output = tokio::task::spawn_blocking(move || {
        set_outline_on_bytes(&input, outline, request.offset, request.view_mode)
    })
    .await
    .context("PDF 写入任务异常")?
    .map_err(|error| ApiError::BadRequest(format!("写入 PDF 目录失败: {error}")))?;
    tokio::fs::write(&document.output_path, output).await?;
    Ok(())
}

async fn download_document(
    State(state): State<AppState>,
    Path(id): Path<Uuid>,
) -> Result<Response<Body>, ApiError> {
    let document = state.store.ready(id).await?;
    let bytes = tokio::fs::read(document.output_path).await?;
    let output_name = format!("quickoutline-{id}.pdf");
    let disposition = HeaderValue::from_str(&format!("attachment; filename=\"{output_name}\""))
        .map_err(|error| ApiError::Internal(error.into()))?;

    Response::builder()
        .header(CONTENT_TYPE, "application/pdf")
        .header(CONTENT_DISPOSITION, disposition)
        .body(Body::from(bytes))
        .map_err(|error| ApiError::Internal(error.into()))
}

fn validate_outline(root: &Bookmark, page_count: u32) -> Result<(), String> {
    if root.level != 0 {
        return Err("目录根节点层级必须为 0".to_string());
    }
    let mut ids = HashSet::new();
    let mut node_count = 0usize;
    validate_nodes(&root.children, 1, page_count, &mut ids, &mut node_count)
}

fn validate_nodes(
    nodes: &[Bookmark],
    expected_level: i32,
    page_count: u32,
    ids: &mut HashSet<String>,
    node_count: &mut usize,
) -> Result<(), String> {
    for node in nodes {
        *node_count += 1;
        if *node_count > 20_000 {
            return Err("目录节点数量超过 20000".to_string());
        }
        if node.id.trim().is_empty() || !ids.insert(node.id.clone()) {
            return Err("目录节点 ID 为空或重复".to_string());
        }
        if node.title.trim().is_empty() {
            return Err("目录标题不能为空".to_string());
        }
        if node.level != expected_level {
            return Err(format!("目录“{}”层级不正确", node.title));
        }
        if let Some(page) = node.page_num
            && (page < 1 || page as u32 > page_count)
        {
            return Err(format!("目录“{}”页码超出 PDF 范围", node.title));
        }
        validate_nodes(
            &node.children,
            expected_level + 1,
            page_count,
            ids,
            node_count,
        )?;
    }
    Ok(())
}

fn sanitize_file_name(value: &str) -> Result<String, ApiError> {
    std::path::Path::new(value)
        .file_name()
        .and_then(|name| name.to_str())
        .filter(|name| !name.trim().is_empty())
        .map(str::to_string)
        .ok_or_else(|| ApiError::BadRequest("上传文件名无效".to_string()))
}

impl From<std::io::Error> for ApiError {
    fn from(value: std::io::Error) -> Self {
        Self::Internal(value.into())
    }
}

#[cfg(test)]
mod tests {
    use outline_core::pdf_outline::model::Bookmark;

    use super::validate_outline;

    fn root_with_page(page_num: i32, level: i32) -> Bookmark {
        Bookmark {
            id: "root".to_string(),
            title: "Outlines".to_string(),
            page_num: None,
            level: 0,
            children: vec![Bookmark {
                id: "chapter".to_string(),
                title: "第一章".to_string(),
                page_num: Some(page_num),
                level,
                children: Vec::new(),
            }],
        }
    }

    #[test]
    fn accepts_valid_outline() {
        assert!(validate_outline(&root_with_page(1, 1), 10).is_ok());
    }

    #[test]
    fn rejects_invalid_page_and_level() {
        assert!(validate_outline(&root_with_page(11, 1), 10).is_err());
        assert!(validate_outline(&root_with_page(1, 2), 10).is_err());
    }
}
