use std::env;
use std::net::SocketAddr;
use std::path::PathBuf;
use std::time::Duration;

use anyhow::{Context, Result};

#[derive(Debug, Clone)]
pub struct Config {
    pub bind_addr: SocketAddr,
    pub storage_dir: PathBuf,
    pub max_upload_bytes: usize,
    pub document_ttl: Duration,
}

impl Config {
    pub fn from_env() -> Result<Self> {
        let bind_addr = required("MINIAPP_API_ADDR")?
            .parse()
            .context("MINIAPP_API_ADDR 不是有效的监听地址")?;
        let storage_dir = PathBuf::from(required("MINIAPP_STORAGE_DIR")?);
        let max_upload_bytes = required("MINIAPP_MAX_UPLOAD_BYTES")?
            .parse()
            .context("MINIAPP_MAX_UPLOAD_BYTES 不是有效的正整数")?;
        let ttl_seconds: u64 = required("MINIAPP_DOCUMENT_TTL_SECONDS")?
            .parse()
            .context("MINIAPP_DOCUMENT_TTL_SECONDS 不是有效的正整数")?;

        if max_upload_bytes == 0 {
            anyhow::bail!("MINIAPP_MAX_UPLOAD_BYTES 必须大于 0");
        }
        if ttl_seconds == 0 {
            anyhow::bail!("MINIAPP_DOCUMENT_TTL_SECONDS 必须大于 0");
        }

        Ok(Self {
            bind_addr,
            storage_dir,
            max_upload_bytes,
            document_ttl: Duration::from_secs(ttl_seconds),
        })
    }
}

fn required(name: &str) -> Result<String> {
    env::var(name).with_context(|| format!("缺少环境变量 {name}"))
}
