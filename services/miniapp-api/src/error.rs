use axum::Json;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use serde::Serialize;

#[derive(Debug)]
pub enum ApiError {
    BadRequest(String),
    NotFound,
    Conflict(String),
    PayloadTooLarge,
    Internal(anyhow::Error),
}

impl ApiError {
    pub fn client_message(&self) -> String {
        match self {
            Self::BadRequest(message) | Self::Conflict(message) => message.clone(),
            Self::NotFound => "文档不存在或已过期".to_string(),
            Self::PayloadTooLarge => "PDF 文件超过允许大小".to_string(),
            Self::Internal(_) => "服务器处理失败".to_string(),
        }
    }
}

#[derive(Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
enum ErrorBody {
    BadRequest { message: String },
    NotFound { message: String },
    Conflict { message: String },
    PayloadTooLarge { message: String },
    Internal { message: String },
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        let client_message = self.client_message();
        let (status, body) = match self {
            Self::BadRequest(_) => (
                StatusCode::BAD_REQUEST,
                ErrorBody::BadRequest {
                    message: client_message,
                },
            ),
            Self::NotFound => (
                StatusCode::NOT_FOUND,
                ErrorBody::NotFound {
                    message: client_message,
                },
            ),
            Self::Conflict(_) => (
                StatusCode::CONFLICT,
                ErrorBody::Conflict {
                    message: client_message,
                },
            ),
            Self::PayloadTooLarge => (
                StatusCode::PAYLOAD_TOO_LARGE,
                ErrorBody::PayloadTooLarge {
                    message: client_message,
                },
            ),
            Self::Internal(error) => {
                tracing::error!(error = %error, "请求处理失败");
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    ErrorBody::Internal {
                        message: client_message,
                    },
                )
            }
        };
        (status, Json(body)).into_response()
    }
}

impl From<anyhow::Error> for ApiError {
    fn from(value: anyhow::Error) -> Self {
        Self::Internal(value)
    }
}
