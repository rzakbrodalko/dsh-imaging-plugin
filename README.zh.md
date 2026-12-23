# dsh-imaging-plugin

[Polski](README.md) | 中文

**通过 QwenCloud Qwen Image 3.0 在 DeepSeek Harness（DSH）中生成和编辑图像。**

直接在对话中根据文字描述生成图像，也可以编辑现有照片或插画。模型调用 `imaging_generate` 或 `imaging_edit`；结果保存在本地、写入本地历史，并作为图像显示在聊天中。

这是一个社区插件，不是 DeepSeek 或 QwenCloud 官方项目。

## 功能

- **对话内生成**：当你请求插画、绘图或视觉设计时，`imaging_generate` 会根据文字描述创建新图像。
- **图像编辑**：`imaging_edit` 根据指令修改现有图像，接受 1–3 张输入图像：本地文件或公开 URL。
- **五个工具**：`imaging_generate`、`imaging_edit`、`imaging_history`、`imaging_status` 和 `imaging_models`。历史、状态和模型列表不会生成图像，也不会消耗 QwenCloud 额度。
- **两个模型**：`qwen-image-3.0`（默认，标准版）和 `qwen-image-3.0-pro`（质量更高，费用也更高）。
- **本地保存与预览**：原始字节保存到 `$DSH_HOME/imaging`，规范化副本作为 DSH 图像附件返回，并在对话中可见。
- **历史**：成功的生成和编辑记录追加到 `$DSH_HOME/imaging/manifest.jsonl`；`imaging_history` 返回最近的记录，不调用 API。
- **质量参数**：`imaging_generate` 支持 `promptExtendMode`（`direct`/`agent`）和 `enableThinking`；两个工具都接受尺寸、图像数量、负向提示词、随机种子和水印参数。
- **DSH 凭据**：每次调用时从 DSH 凭据库读取 `QWENCLOUD_API_KEY`；也可在配置中更改引用名称。密钥绝不会出现在工具结果、历史或配置中。
- **容错**：对 HTTP 429 进行有限次数的重试。5xx 和超时不会自动重试，以避免重复计费。如果文件或附件之一保存失败，另一份可用结果仍会保留。
- **无运行时依赖**：仅使用 Node.js 内置模块，无需构建步骤。

默认端点为 `https://eu-central-1.maas.qwencloudapi.com/compatible-mode/v1/images/generations`（法兰克福）。Qwen Image 3.0 可在部署范围为 **Global** 的 QwenCloud 工作区中使用，不提供仅限欧盟（EU）范围的服务。

## 环境要求

- DeepSeek Harness `^0.3.0-rc.5`（已在 `0.3.0-rc.5` 中准备并验证）。
- Node.js 20 或更高版本。
- 在法兰克福（`eu-central-1`）区域创建的 QwenCloud 按量付费 API 密钥。
- 法兰克福区域、部署范围为 **Global** 的 QwenCloud 工作区。
- 默认配置要求：在 DSH 中保存引用名为 `QWENCLOUD_API_KEY` 的凭据。

## 安装

### 从 GitHub 安装

要跟踪特定提交或 fork，请使用带完整提交哈希的 Git 规格安装：

```text
git+https://github.com/rzakbrodalko/dsh-imaging-plugin.git#<完整的 40 位提交哈希>
```

请使用完整提交，而不是分支或标签，以便 DSH 之后更新插件包。仓库根目录就是插件包根目录。目前该包尚未发布到 npm。

### 本地开发安装

在 **插件 → 添加插件** 中将 checkout 安装为本地 bundle，或使用 `plugin_manager`，将绝对目录路径作为 `target`：

```text
plugin_manager(action="install_bundle", target="C:\\Users\\rzakb\\Workspace\\dsh-imaging-plugin")
```

链接安装会就地读取文件，对整个 DSH profile 生效，重启后仍然保留。修改 Host 代码后，重新加载插件行或重启 DSH。

## 配置

包默认配置如下：

```yaml
- insert:
    - id: dsh-imaging
      name: 'dsh-imaging-plugin'
      config:
        baseURL: https://eu-central-1.maas.qwencloudapi.com/compatible-mode
        model: qwen-image-3.0
        apiKeyEnv: QWENCLOUD_API_KEY
        timeoutMs: 600000
        rateLimitRetries: 2
```

| 字段 | 默认值 | 含义 |
|---|---|---|
| `baseURL` | 上面的法兰克福端点 | 兼容 OpenAI 的 API 基础地址。可以带或不带 `/v1`；也接受完整的 `/v1/images/generations` 地址。 |
| `model` | `qwen-image-3.0` | 默认模型：`qwen-image-3.0` 或 `qwen-image-3.0-pro`。 |
| `apiKeyEnv` | `QWENCLOUD_API_KEY` | DSH 凭据引用名称。 |
| `outputDir` | `$DSH_HOME/imaging` | 原始图像保存目录。 |
| `timeoutMs` | `600000` | 单次请求超时（毫秒），范围 1000–3600000。 |
| `rateLimitRetries` | `2` | 仅针对 HTTP 429 的重试次数，范围 0–5。 |

配置不包含明文 API 密钥字段。更改凭据库中的密钥后，下一次工具调用立即生效，无需重启。如果 QwenCloud provider 使用其他引用名称，请设置 `apiKeyEnv`。

要更改端点、模型或其他字段，请在 `$DSH_HOME/profiles/<profile>/cordis.patch.yml` 中添加覆盖 `id: dsh-imaging` 的条目并写入完整配置——覆盖会替换该行的整个配置。例如：

```yaml
- id: dsh-imaging
  name: dsh-imaging-plugin
  config:
    baseURL: https://eu-central-1.maas.qwencloudapi.com/compatible-mode
    model: qwen-image-3.0-pro
    apiKeyEnv: QWENCLOUD_API_KEY
    timeoutMs: 600000
    rateLimitRetries: 2
```

0.2.0 版本没有 Plugin Manager 配置面板。保存后重新加载插件。不要在配置文件中写入 API 密钥。

## 使用

### 生成

直接用自然语言在对话中请求：

```text
生成一张图片：清晨法兰克福的一家小面包店，温暖的窗光，木柜台上摆着新鲜面包和糕点，柔和的胶片摄影，安静而温馨。
```

模型会调用：

```text
imaging_generate({
  prompt: "清晨法兰克福的一家小面包店，温暖的窗光，木柜台上摆着新鲜面包和糕点，柔和的胶片摄影，安静而温馨",
  model: "qwen-image-3.0-pro",
  size: "1024x1024",
  n: 1,
  negative: "模糊，水印",
  promptExtend: true,
  promptExtendMode: "direct",
  enableThinking: true,
  seed: 7,
  watermark: false,
  name: "bakery"
})
```

`imaging_generate` 接受以下参数：

- `prompt`：必填，非空图像描述；
- `model`：`qwen-image-3.0` 或 `qwen-image-3.0-pro`；
- `size`：`WIDTHxHEIGHT`（`x` 或 `*` 分隔符）或 `auto`；默认 `1024x1024`，总像素面积须在 262144–4194304 之间，宽高比须在 1:8–8:1 之间；
- `n`：图像数量 1–6，默认 1；
- `negative`：可选负向提示词；
- `promptExtend`：服务是否可改写或扩写提示词；省略时使用服务默认值；
- `promptExtendMode`：`direct` 直接改写提示词；`agent` 使用智能体式提示词增强，并且仅适用于文本到图像生成；
- `enableThinking`：服务是否可使用思考模式；仅在 `promptExtend: true` 时有效；
- `seed`：可选随机种子 0–2147483647；
- `watermark`：是否添加水印；省略时使用服务默认值；
- `name`：可选文件名前缀，不安全字符会被替换。

### 编辑图像

指定图像并描述修改，例如：

```text
编辑图像 images/bakery.png：把白天改成夜晚，在窗边加入温暖灯光，保持原有构图。
```

模型会调用：

```text
imaging_edit({
  prompt: "把白天改成夜晚，在窗边加入温暖灯光，保持原有构图",
  images: ["C:\\images\\bakery.png"],
  model: "qwen-image-3.0",
  size: "1024x1024",
  n: 1,
  seed: 42,
  name: "night-bakery"
})
```

`imaging_edit` 接受与 `imaging_generate` 相同的参数，但不包括 `promptExtendMode` 和 `enableThinking`，并额外接受：

- `images`：包含 1–3 张输入图像的数组；每一项可以是本地路径或公开的 `http(s)://` URL。

本地路径必须指向以下允许目录之一中的文件：

- 当前会话工作区；
- 已配置的 `outputDir`；
- `$DSH_HOME/imaging`；
- `$DSH_HOME/attachments`。

支持 JPEG、PNG、WEBP、GIF、BMP 和 TIFF 格式，每张最多 10 MiB。相对路径相对于会话目录解析。DSH 会在对话中规范化附件，但插件读取的是指定源文件的原始内容。

### 历史、状态与模型

```text
imaging_history({ limit: 10 })
```

返回 `$DSH_HOME/imaging/manifest.jsonl` 中最新的记录：操作类型、提示词、模型、参数、图像路径、编辑来源，以及文件是否仍然存在。`limit` 范围为 1–50，默认 10。历史记录不包含 API 密钥，也不包含 base64 图像数据。

不生成图像，仅检查后端：

```text
imaging_status
```

结果会显示端点、区域、模型、保存目录、历史文件、超时、429 重试次数、图像限制，以及密钥是否可用（`keyReady`）和来源类型。结果不包含密钥值。

查看模型列表：

```text
imaging_models
```

## 保存、隐私与费用

- 提示词、请求参数、`Authorization` 头中的密钥，以及以 `data:` URL 形式发送的本地输入图像，只会发送到已配置的 QwenCloud 端点。更改 `baseURL` 会将数据发往其他地址。
- 如果在 `images` 中提供公开 URL，QwenCloud 会自行下载该资源。只使用可以披露给该服务的地址；不要提供需要身份验证的私有地址。
- 原始输出图像字节使用唯一文件名保存到 `outputDir`，不会自动删除。
- 本地文件写入失败时，图像仍可能以内联预览返回，并在结果中警告缺少本地副本。如果附件也无法创建，工具会返回带原因的错误。
- DSH 还会在 `$DSH_HOME/attachments` 中保存规范化副本作为附件。规范化可能改变对话中所显示副本的格式或尺寸。
- 历史清单包含提示词、参数、编辑来源的本地路径或 URL、结果路径、用量指标和警告。它不包含 API 密钥或 base64 数据。该文件可能包含私人描述和路径；如要清除，请删除对应行，这不会删除图像文件。
- 插件不发送遥测，不联系已配置 QwenCloud API 以外的其他服务；仅当服务返回 `url` 而不是 `base64` 时，下载临时结果图像地址。
- 每次成功的 `imaging_generate` 或 `imaging_edit` 请求均由 QwenCloud 按所选模型与区域的价格计费。`imaging_status`、`imaging_models` 和 `imaging_history` 不会发出付费请求。
- 遇到 HTTP 429 时，插件最多重试 `rateLimitRetries` 次，遵守 `Retry-After` 响应头，并将等待时间限制为 30 秒。5xx 响应和超时不会自动重试，因为请求可能已经被接受并计费。

## 0.2.0 版本的限制

- 仅支持同步请求；未实现 QwenCloud 异步模式。
- **插件**页面没有图形化设置面板，对话输入框没有按钮，也没有历史清理工具；配置位于插件行，历史可以按 JSONL 文件编辑。
- 5xx 错误和超时不会自动重试；只有 HTTP 429 会重试。
- 编辑基于提示词；不支持蒙版、本地局部重绘或专门的人脸保持模式。
- 历史仅包含从 0.2.0 开始执行的调用；之前的图像不会自动导入。
- 编辑输入限制为 1–3 张图像，每张 10 MiB。公开 URL 必须可被 QwenCloud 访问。
- `imaging_status` 只检查凭据是否存在，不发起付费请求或连接测试。
- `promptExtendMode` 和 `enableThinking` 仅适用于 `imaging_generate`。
- 仅支持 `qwen-image-3.0` 和 `qwen-image-3.0-pro` 两个模型。

## 故障排查

| 现象 | 检查 |
|---|---|
| `keyReady: false` | 检查 DSH 是否在 `QWENCLOUD_API_KEY` 下保存密钥；如果 provider 使用其他引用，请在 `apiKeyEnv` 中设置。 |
| HTTP 400、403 或 404 / 无法访问模型 | 法兰克福区域、**Global** 部署范围、正确的模型名称，以及在该区域创建的密钥。 |
| HTTP 401 / 密钥无效或已过期 | `imaging_status` 仍可能显示 `keyReady: true`，因为它只检查凭据是否存在。请在 DSH 中更新 `apiKeyEnv`（默认 `QWENCLOUD_API_KEY`）引用的密钥，然后重试。 |
| `Local reference image is outside the allowed image directories` | 将图像移入会话目录、`outputDir`、`$DSH_HOME/imaging` 或 `$DSH_HOME/attachments`。不要使用指向这些目录之外的符号链接。 |
| `Reference image exceeds the 10 MiB limit` 或格式错误 | 将文件缩小到 10 MiB 以内，并使用 JPEG、PNG、WEBP、GIF、BMP 或 TIFF。 |
| `model must be one of...`、`n must be...` 或 `size` 校验错误 | 上面列出的参数允许值和面积、比例限制。 |
| 对话中有图像，但没有本地文件 | 写入权限、磁盘剩余空间和 `outputDir` 路径；结果中的警告会给出原因。 |
| 文件已保存，但对话中没有内联预览 | 附件服务是否可用（`imaging_status` 中的 `inlinePreview`），以及结果中是否有附件错误警告。 |
| 重试后仍然 HTTP 429 | 减少并行调用数量或增大 `rateLimitRetries`；插件遵守 `Retry-After`，最多等待 30 秒。 |
| HTTP 5xx 或请求超时 | 增大 `timeoutMs` 或手动重试。插件不会自动重试这类请求。 |
| 更新后历史为空 | `imaging_history` 只显示 0.2.0 之后执行的操作；同时在 `imaging_status` 中检查历史文件是否可访问。 |
| 新会话中看不到 `imaging_*` 工具 | 检查 **插件** 页面中同一 profile 下的包是否已启用、DSH 版本是否满足要求，以及 preset 是否提供工具。 |

## 开发

无依赖、无构建步骤。

```bash
npm test
npm run check
```

测试使用本地 HTTP 服务器，不会调用付费 QwenCloud API。覆盖生成、编辑、允许的图像来源、历史清单、429 重试、5xx 响应以及部分保存失败。

结构：

- `index.js`：Host 入口；五个工具、校验、参考图像、API 调用、文件和附件保存、历史清单。
- `cordis.patch.yml`：默认插件行和配置。
- `test/smoke.mjs`：基于本地 HTTP 服务器的单元和集成测试。
- `locale/en.json`、`locale/pl.json`、`locale/zh.json`：UI 中的插件元数据。
- `icon.svg`：插件图标。

## 许可证

MIT，见 [LICENSE](LICENSE)。
