use anyhow::Result;
use quickoutline_miniapp_api::{build_app, config::Config};
use tokio::net::TcpListener;
use tracing::info;
use tracing_subscriber::EnvFilter;

#[tokio::main]
async fn main() -> Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(EnvFilter::from_default_env())
        .init();

    let config = Config::from_env()?;
    let (app, store) = build_app(&config).await?;
    store.spawn_cleanup_task();

    let listener = TcpListener::bind(config.bind_addr).await?;
    info!(address = %config.bind_addr, "小程序 API 已启动");
    axum::serve(listener, app).await?;
    Ok(())
}
