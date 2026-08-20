# 小程序目录服务

服务端只负责小程序专属的 HTTP、临时文档和任务状态，PDF 目录处理依赖仓库中的 `crates/core`。

## 本地启动

必须显式配置以下环境变量：

```bash
export MINIAPP_API_ADDR=127.0.0.1:18080
export MINIAPP_STORAGE_DIR=/absolute/path/to/miniapp-storage
export MINIAPP_MAX_UPLOAD_BYTES=52428800
export MINIAPP_DOCUMENT_TTL_SECONDS=3600
export RUST_LOG=info
```

启动服务：

```bash
cargo run --manifest-path services/miniapp-api/Cargo.toml
```

## 接口

- `POST /api/documents`：使用 `file` 字段上传 PDF。
- `PUT /api/documents/{id}/outline`：写入目录树。
- `GET /api/documents/{id}/download`：下载生成后的 PDF。
