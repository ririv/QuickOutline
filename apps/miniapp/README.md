# 小程序前端

当前实现使用 Worker 中的 Rust WebAssembly 在微信端侧读取、编辑和写回 PDF 目录。PDF 不会上传到服务器，计算不会阻塞页面线程。

## 安装

```bash
cd apps/miniapp
bun install
```

## 构建

首次构建需要安装 Rust WASM 目标：

```bash
rustup target add wasm32-unknown-unknown
```

构建时必须显式设置微信小程序 AppID：

```bash
MINIAPP_APP_ID=wx-your-app-id \
bun run build:weapp
```

构建命令会先编译 `apps/miniapp/rust`，再把 WASM 放入小程序代码包。最终结果位于 `apps/miniapp/dist`，同时生成根目录下的 `project.config.json`。使用微信开发者工具打开 `apps/miniapp`。

第一版明确限制为 30 MB 以内的 PDF。发布前需要在 iOS 和 Android 真机验证内存占用，再决定是否调整限制。

## 页码偏移

编辑页支持设置整数页码偏移量。写入 PDF 时按照“实际 PDF 页码 = 目录页码 + 偏移量”计算目录目标页；例如偏移量为 `3` 时，目录页 `1` 链接到 PDF 第 `4` 页。

`services/miniapp-api` 作为未来可选的服务端模式保留，当前小程序不会调用它。
