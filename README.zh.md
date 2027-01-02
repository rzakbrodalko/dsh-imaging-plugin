# dsh-imaging-plugin

[English](README.md) | 中文

**通过可插拔的 QwenCloud 与 OpenAI Images 提供商，在 DeepSeek Harness（DSH）中生成和编辑图像。**

直接在对话中根据文字描述生成图像，也可以编辑现有照片或插画。模型调用 `imaging_generate` 或 `imaging_edit`；结果保存在本地、写入本地历史，并作为图像显示在聊天中。你还可以在侧边栏的 **图像** 画廊中查看、再次运行和编辑结果。

这是一个社区插件，不是 DeepSeek、QwenCloud 或 OpenAI 官方项目。

1.1.2 保留 1.1.1 对 DSH 0.4.0-rc.1 和 0.3.0-rc.5 的兼容性，并在方形画廊卡片中显示完整图像而不裁剪。1.1.0 的变体工作流保持不变。五个 `imaging_*` 工具名称和核心参数、配置字段名及默认值、提供商 id 和清单读取格式计划保持向后兼容；破坏性变更需要新的主版本。内部 RPC 端点和 UI 呈现不属于这项兼容性承诺。

## 截图

![带完整留边预览、提示词搜索、生成/编辑筛选、类别色卡片和本地存储计数的图像画廊](https://raw.githubusercontent.com/rzakbrodalko/dsh-imaging-plugin/main/docs/screenshots/gallery.webp)

*画廊——完整预览、提示词搜索、类型筛选、类别色和本地存储。*

![显示复制图像、在文件夹中显示和下载原始图像按钮的图像查看器](https://raw.githubusercontent.com/rzakbrodalko/dsh-imaging-plugin/main/docs/screenshots/viewer.webp)

*查看器——复制原图、在文件管理器中显示或下载原图。*

## DSH Plugin 收录声明

This project authorizes [DSH Plugin](https://dsh-plugin.org/) to list this repository and display its plugin information.

本项目授权 [DSH Plugin](https://dsh-plugin.org/) 收录本仓库并展示其插件信息。

市场分类：**工具与能力（Tools & Capabilities）** → **网络与 API（Network & API）**。

## 功能

- **可插拔图像提供商**：`qwencloud`（默认）和 `openai`。当前提供商只暴露其支持的参数。
- **对话内生成**：当你请求插画、绘图或视觉设计时，`imaging_generate` 会根据文字描述创建新图像。
- **图像编辑**：`imaging_edit` 根据指令修改现有图像，使用 1–3 张参考图像。
- **五个工具**：`imaging_generate`、`imaging_edit`、`imaging_history`、`imaging_status` 和 `imaging_models`。历史、状态和模型查询不会生成图像，也不会消耗提供商额度。
- **本地保存与预览**：原始字节保存到 `$DSH_HOME/imaging`，规范化副本作为 DSH 图像附件返回，并在对话中可见。
- **历史**：成功的生成和编辑记录追加到 `$DSH_HOME/imaging/manifest.jsonl`，并记录创建它的提供商。`imaging_history` 返回最近的记录，不调用提供商；支持 offset 分页，并可按需包含已隐藏的记录。
- **侧边栏画廊**：**图像** 面板显示最近 20 条历史记录，包含预览、提示词和元数据。**加载更多** 获取更早的分页；包含多张图像的记录会显示所有缩略图和应用内查看器。可在卡片上复制提示词、再次运行操作，或编辑记录中选定的图像。
- **存储计数与清理**：画廊页头显示本地图像占用的空间和文件数量。每张卡片都有明确的 **删除** 操作：隐藏记录并保留本地文件（可从 **显示已隐藏** 恢复），或永久删除记录及其本地图像文件。DSH 预览副本由 DSH 单独管理，会继续保留。
- **搜索与筛选**：画廊工具栏支持按提示词搜索（不区分大小写和拉丁变音符号，所有以空白分隔的词都必须匹配），按操作类型和提供商筛选，并对匹配结果分页。`imaging_history` 接受 `query`、`kind` 和 `provider`。
- **在插件页面配置**：`dsh-imaging-plugin` 的插件页面提供设置表单，可修改提供商、端点、默认模型、凭据引用、输出目录、超时和 HTTP 429 重试上限，并提供仅写入的 API 密钥输入框。保存设置通过 DSH 配置编辑器完成并会重新加载插件；保存或清除密钥使用 DSH 凭据库，无需重新加载插件。
- **DSH 凭据**：每个提供商都有自己的默认凭据引用。密钥绝不会出现在工具输出、历史或配置中。
- **容错**：对 HTTP 429 进行有限次数的重试。5xx 和超时不会自动重试，以避免重复计费。如果文件或附件之一保存失败，另一份可用结果仍会保留。
- **无 npm 依赖**：Host 仅使用 Node.js 内置模块，客户端使用 DSH 提供的 React；无需构建步骤。
- **两种界面语言**：英语和中文。

## 支持的提供商

| 提供商 id | 显示名称 | 默认 base URL | 默认模型 | 默认密钥引用 |
|---|---|---|---|---|
| `qwencloud` | QwenCloud Qwen Image 3.0 | `https://eu-central-1.maas.qwencloudapi.com/compatible-mode` | `qwen-image-3.0`（或 `qwen-image-3.0-pro`） | `QWENCLOUD_IMAGE_API_KEY` |
| `openai` | OpenAI Images | `https://api.openai.com/v1` | `gpt-image-1` | `OPENAI_API_KEY` |

提供商特有行为：

- **QwenCloud** 在生成和编辑时都使用其兼容 OpenAI 的 JSON 图像端点。编辑时把 `image` 作为顶层字段发送，内容为数据 URL 或公开 URL，并接受 JPEG、PNG、WEBP、GIF、BMP 和 TIFF 参考图像。它支持 `negative`、`promptExtend`、`promptExtendMode`、`enableThinking`、`seed` 和 `watermark`；每次生成最多 6 张图像，每次编辑最多 3 张参考图像。
- **OpenAI Images** 生成时向 `/images/generations` 发送 JSON，编辑时向 `/images/edits` 发送 multipart 表单数据。编辑需要本地参考文件（远程 URL 必须先下载到允许的目录中），接受 PNG、JPEG 和 WEBP 参考图像，单一文件使用 `image`，多个文件使用 `image[]`。其工具 schema 不包含 QwenCloud 专属参数。所选 OpenAI 模型或兼容网关是否支持编辑和多张输入取决于具体模型。
- 提供商通过 id 显式选择；插件不会根据 base URL 猜测。自定义 base URL 可以让 `openai` 适配器指向兼容 OpenAI 的网关。

QwenCloud 的默认法兰克福端点为 `https://eu-central-1.maas.qwencloudapi.com/compatible-mode/v1/images/generations`；Qwen Image 3.0 需要部署范围为 **Global** 的 QwenCloud 工作区，不提供仅限欧盟范围的服务。

## 环境要求

- DeepSeek Harness `^0.3.0-rc.5 || ^0.4.0-rc.1`（已在 `0.3.0-rc.5` 中准备并验证；兼容性已在 `0.4.0-rc.1` 上验证）。
- Node.js 20 或更高版本。
- 所选提供商的账户和 API 密钥：
  - QwenCloud：在法兰克福（`eu-central-1`）区域创建的按量付费密钥，以及部署范围为 **Global** 的工作区。
  - OpenAI Images：OpenAI API 密钥（或兼容 OpenAI 网关的 API 密钥），并能访问所选模型。
- QwenCloud 默认配置：在 DSH 中保存引用名为 `QWENCLOUD_IMAGE_API_KEY` 的凭据。

## 安装

### 从 npm 安装

在 DSH 中打开 **插件 → 添加插件**，输入：

```text
dsh-imaging-plugin@1.1.2
```

也可以让 Agent 使用 `plugin_manager`，`action: "install_bundle"`，`target` 填写上面的包规格。安装对当前 profile 生效，重启后保留。

### 从 DSH CLI 安装

使用一条命令从 npm 安装：

```bash
dsh plugin --profile web add dsh-imaging-plugin
```

需要精确版本时也可以使用 `dsh-imaging-plugin@1.1.2`。在 Desktop 中使用 **插件 → 添加插件**；同一个包已发布到 npm。

### 从 GitHub 安装

要跟踪特定提交或 fork，请使用固定提交的 Git 规格安装：

```text
git+https://github.com/rzakbrodalko/dsh-imaging-plugin.git#<完整的 40 位提交哈希>
```

请使用完整提交，而不是分支或标签，以便 DSH 之后更新插件包。仓库根目录就是插件包。

### 本地开发安装

在 **插件 → 添加插件** 中将 checkout 安装为本地 bundle，或使用 `plugin_manager`，将绝对目录路径作为 `target`：

```text
plugin_manager(action="install_bundle", target="C:\\Users\\rzakb\\Workspace\\dsh-imaging-plugin")
```

链接安装会就地读取文件，对整个 DSH profile 生效，重启后仍然保留。修改 Host 代码后，重新加载插件行或重启 DSH。

## 配置

包默认使用 QwenCloud 提供商：

```yaml
- insert:
    - id: dsh-imaging
      name: 'dsh-imaging-plugin'
      config:
        provider: qwencloud
        baseURL: https://eu-central-1.maas.qwencloudapi.com/compatible-mode
        model: qwen-image-3.0
        apiKeyEnv: QWENCLOUD_IMAGE_API_KEY
        timeoutMs: 600000
        rateLimitRetries: 2
```

| 字段 | 默认值 | 含义 |
|---|---|---|
| `provider` | `qwencloud` | 图像提供商 id：`qwencloud` 或 `openai`。 |
| `baseURL` | 上表中的提供商默认值 | 提供商 API 基础地址。可以带或不带 `/v1`；完整的生成/编辑 URL 会被规范化。 |
| `model` | 上表中的提供商默认值 | 默认模型。QwenCloud 接受 `qwen-image-3.0` 或 `qwen-image-3.0-pro`；OpenAI 接受任意非空模型 id，并在表单中给出建议列表。 |
| `apiKeyEnv` | 上表中的提供商默认值 | DSH 凭据引用名称。 |
| `outputDir` | `$DSH_HOME/imaging` | 原始图像保存目录。 |
| `timeoutMs` | `600000` | 单次请求超时（毫秒），范围 1000–3600000。 |
| `rateLimitRetries` | `2` | 仅针对 HTTP 429 的重试次数，范围 0–5。 |

配置不包含明文 API 密钥字段。请使用插件设置页面上的仅写入 API 密钥输入框，或直接在 DSH 凭据中保存密钥。更改密钥后，下一次工具调用立即生效，无需重启。

QwenCloud 的默认引用专用于此插件（`QWENCLOUD_IMAGE_API_KEY`），不必与 QwenCloud 聊天提供商相同。`openai` 适配器默认使用 `OPENAI_API_KEY`。0.3.2 之前的版本对 QwenCloud 使用 `QWENCLOUD_API_KEY`；已保存的该凭据不会被删除或复制。升级现有安装后，请在设置页面为专用引用输入密钥，或者如果你确实希望共享，将 `apiKeyEnv` 设为 `QWENCLOUD_API_KEY`。

在 1.1.2 中，打开 **插件** → `dsh-imaging-plugin`，使用设置表单。它可以修改提供商、端点、默认模型、凭据引用、输出目录、超时和 HTTP 429 重试上限，并提供仅写入的 API 密钥输入框。更改提供商时，base URL、模型和凭据引用会重置为该提供商的默认值；保存前请检查。保存设置通过 DSH 配置编辑器完成并会重新加载插件。保存或清除 API 密钥通过 DSH 凭据服务在当前引用下完成；不会重新加载插件，也绝不会返回完整密钥。

也可以在 `$DSH_HOME/profiles/<profile>/cordis.patch.yml` 中手动添加覆盖 `id: dsh-imaging` 的条目并写入完整配置——覆盖会替换该行的整个配置。例如：

```yaml
- id: dsh-imaging
  name: dsh-imaging-plugin
  config:
    provider: qwencloud
    baseURL: https://eu-central-1.maas.qwencloudapi.com/compatible-mode
    model: qwen-image-3.0-pro
    apiKeyEnv: QWENCLOUD_IMAGE_API_KEY
    timeoutMs: 600000
    rateLimitRetries: 2
```

OpenAI Images 配置示例：`provider: openai`、`baseURL: https://api.openai.com/v1`、`model: gpt-image-1`、`apiKeyEnv: OPENAI_API_KEY`。

不要在配置文件中写入 API 密钥。更改 `outputDir` 不会移动旧文件或历史记录。

## 使用

### 生成

直接用自然语言在对话中请求：

```text
生成一张图片：清晨法兰克福的一家小面包店，温暖的窗光，木柜台上摆着新鲜面包和糕点，柔和的胶片摄影，安静而温馨。
```

在默认的 QwenCloud 提供商下，模型会调用：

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

`imaging_generate` 的通用参数：

- `prompt`：必填，非空图像描述；
- `model`：模型 id；QwenCloud 接受 `qwen-image-3.0` 或 `qwen-image-3.0-pro`，OpenAI 接受已配置或自定义的模型 id；
- `size`：`WIDTHxHEIGHT`（`x` 或 `*` 分隔符）或 `auto`；默认 `1024x1024`，总像素面积须在 262144–4194304 之间，宽高比须在 1:8–8:1 之间。这是插件端的宽泛校验；提供商或模型可能只接受更窄的尺寸集合；
- `n`：图像数量 1–6，默认 1；
- `name`：可选文件名前缀，不安全字符会被替换。

在 QwenCloud 下还可使用：

- `negative`：可选负向提示词；
- `promptExtend`：服务是否可改写或扩写提示词；省略时使用服务默认值；
- `promptExtendMode`：`direct` 直接改写提示词；`agent` 使用智能体式提示词增强，并且仅适用于文本到图像生成；
- `enableThinking`：服务是否可使用思考模式；仅在 `promptExtend: true` 时有效；
- `seed`：可选随机种子 0–2147483647；
- `watermark`：是否添加水印；省略时使用服务默认值。

在 OpenAI Images 下只暴露通用参数；直接传入 QwenCloud 专属参数会返回“提供商不支持”的错误。

### 编辑图像

指定图像并描述修改，例如：

```text
编辑图像 images/bakery.png：把白天改成夜晚，在窗边加入温暖灯光，保持原有构图。
```

在默认的 QwenCloud 提供商下，模型会调用：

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

`imaging_edit` 接受通用参数（`prompt`、`model`、`size`、`n`、`name`）和提供商专属参数，另外还接受：

- `images`：包含 1–3 张输入图像的数组。对于 QwenCloud，每一项可以是本地路径或公开的 `http(s)://` URL；对于 OpenAI Images，每一项必须是本地路径，远程图像需要先下载到允许的目录中。
- 对于 QwenCloud，还接受 `negative`、`promptExtend`、`seed`、`watermark`。`promptExtendMode` 和 `enableThinking` 仅适用于 `imaging_generate`。

本地路径必须指向以下允许目录之一中的文件：

- 当前会话工作区；
- 已配置的 `outputDir`；
- `$DSH_HOME/imaging`；
- `$DSH_HOME/attachments`。

QwenCloud 接受 JPEG、PNG、WEBP、GIF、BMP 和 TIFF 参考图像；OpenAI Images 接受 PNG、JPEG 和 WEBP。每张参考图像最多 10 MiB。相对路径相对于会话目录解析。DSH 会在对话中规范化附件，但插件读取的是指定源文件的原始内容。

### OpenAI Images 提供商

在设置表单中将 **提供商** 选择为 `OpenAI Images`（或在配置中设置 `provider: openai`）。默认值变为：

```text
baseURL:    https://api.openai.com/v1
model:      gpt-image-1
apiKeyEnv:  OPENAI_API_KEY
```

模型字段可以自由填写，因此可以使用更新的模型 id 和兼容网关；表单建议 `gpt-image-1`、`gpt-image-1-mini`、`dall-e-3` 和 `dall-e-2`。请检查所选模型是否支持所需操作（例如编辑和多张输入取决于模型）。插件执行上述宽泛的尺寸校验；例如 `gpt-image-1` 通常接受 `auto`、`1024x1024`、`1024x1536` 和 `1536x1024`，但适配器不会强制使用特定模型的封闭列表。

生成时向 `/images/generations` 发送 JSON。编辑时向 `/images/edits` 发送 multipart 表单，单一文件使用 `image`，多个文件使用 `image[]`。适配器期望 OpenAI Images 风格的响应，其中包含 `data[].b64_json` 或 `data[].url`；URL 结果会下载到本地。所有生成和编辑的图像仍会保存为本地文件、DSH 附件、历史记录和画廊卡片。

### 历史、状态与模型

```text
imaging_history({ limit: 10, offset: 0, query: "choinka", kind: "generate", provider: "qwencloud" })
```

返回 `$DSH_HOME/imaging/manifest.jsonl` 中最新的记录：操作类型、提供商、提示词、模型、参数、图像路径、编辑来源，以及文件是否仍然存在。`limit` 范围为 1–50，默认 10；`offset` 用于跳过最新记录以加载后续页面；`includeHidden: true` 会包含从画廊隐藏的记录。响应还包含 `offset`、`limit`、`hasMore`、`hiddenCount`、`manifestTotal`、`storage`（本地图像文件数量与字节数）、`providers`，以及实际应用的 `query`、`kind`、`provider`。

`query` 搜索提示词文本：匹配不区分大小写和拉丁变音符号（所以 `swieta` 可以匹配 `święta`），且所有以空白分隔的词都必须出现在提示词中。查询长度最多 200 个字符。`kind` 接受 `generate`、`edit` 或 `all`；`provider` 接受已配置的提供商 id 或 `all`。历史记录不包含 API 密钥，也不包含 base64 图像数据。

画廊的 **再次生成**、**再次运行编辑** 和编辑操作要求记录的提供商与当前提供商一致。没有提供商字段的旧记录按 QwenCloud 处理。请在设置中切换提供商，以重新运行由其他提供商创建的记录。

不生成图像，仅检查后端：

```text
imaging_status
```

结果会显示提供商、端点、模型、保存目录、历史文件、超时、429 重试次数、能力、图像限制，以及密钥是否可用（`keyReady`）和来源类型。结果不包含密钥值。

查看当前提供商的模型选项和能力：

```text
imaging_models
```

### 侧边栏画廊

在左侧栏选择 **图像**。画廊会加载清单中最近 20 条可见记录和后端状态。**加载更多** 获取下一页更早的记录；**刷新** 回到第一页，返回 DSH 窗口时也会自动刷新。

页头显示 **本地图像存储**——清单引用的本地图像文件的总大小和数量，包括隐藏记录。DSH 预览副本由 DSH 单独管理，不计入此计数。

画廊上方的工具栏包含 **搜索** 输入框（占位符为 `搜索提示词…`）和 **清除搜索**，以及 **类型** 和按条件显示的 **提供商** 筛选。搜索不区分大小写和变音符号；所有以空白分隔的词都必须匹配，因此 `swieta choinka` 能找到“Święta choinka”。输入后稍等片刻即可刷新结果，支持 **加载更多**，并显示匹配记录数量。**类型** 用于筛选“生成”或“编辑”记录；当历史中包含多个提供商时才显示 **提供商** 筛选。**清除搜索** 只清除文本查询，无匹配状态提供 **清除筛选**，同时重置搜索和两个筛选条件。搜索和筛选先于隐藏记录规则：启用 **显示已隐藏** 后，匹配的隐藏记录也会被列出并计入。

每张卡片显示记录中第一张可用图像的预览（有多个结果时显示数量）、操作类型、日期、模型、尺寸和提示词。包含多张图像的记录会通过缩略图条显示所有可用结果。点击主预览或任意缩略图，可在应用内查看器中打开原始图像；使用上一张/下一张按钮或左右方向键切换，使用 Escape、关闭按钮或点击图像外部关闭。

主预览、缩略图条和 **源图像** 选择器会在方形框架内完整显示图像（必要时留边），而不是裁剪。画廊中始终能看到原始宽高比和构图；图像不会为了填满卡片而被拉伸或裁剪。

当记录包含多张可用图像时，查看器中的 **比较变体** 按钮会切换到所有变体的响应式网格，每个变体标注序号。点击缩略图会在单图视图中打开该图像；Escape 会先退出比较模式，再关闭查看器。比较模式中的每个变体都有 **编辑此图像** 按钮，单图视图的工具栏也会为当前显示的图像提供 **编辑此图像**；两者都会打开编辑表单并预选该变体。

查看器工具栏提供 **复制图像**、**在文件夹中显示** 和 **下载原始图像**。**复制图像** 会把原始图像放入系统剪贴板，可粘贴到 WhatsApp、Messenger、Teams 或其他应用中；非 PNG 图像会先转换为 PNG。**在文件夹中显示** 会打开宿主文件管理器并选中保存的文件（Linux 上打开所在文件夹）。**下载原始图像** 通过浏览器下载流程保存原始文件。受保护的 `imaging-rpc/image` 地址本身不能在 DSH 之外分享。

复制或下载成功后（包括画廊中的 **复制提示词**），被按下的按钮标签会短暂变为 `✓ Copied` 或 `Download started`（约 1.8 秒），并通过屏幕阅读器宣布结果；不会增加单独的成功提示行。错误仍以提示警报显示。

卡片带有细腻的类别色：**生成** 记录使用暖琥珀色调，**编辑** 记录使用冷青灰色调。着色出现在卡片表面、类型徽标、元数据上方的细分隔线以及 **参考图像** 标签上；图像本身从不着色。**类型** 筛选使用同色圆点和选中状态的浅色底。强调色会与 DSH 主题表面 token 混合，以跟随当前主题；文字标签仍然是主要的信息来源。

可用操作：

- **复制提示词**：把提示词复制到剪贴板，按钮会短暂变为 **✓ Copied**（约 1.8 秒），与查看器中的 **复制图像** 一致。
- **再次生成** 或 **再次运行编辑**：在当前提供商与记录一致时，用记录中的提示词和设置重新运行。不会沿用已保存的随机种子，因此会生成新的变体；结果加入历史和画廊。
- **编辑此图像**：展开指令输入框；对于多图记录还会显示 **源图像** 选择行。可在其中选择任意可用变体，也可以从查看器中当前显示的图像或比较网格中的变体开始；所选图像会作为新编辑的输入发送给提供商。编辑表单默认选择第一张可用图像，直到你选择其他图像。
- **删除**：打开两个明确选项：**隐藏记录，保留文件** 或 **删除记录和文件**。两者都只作用于当前记录。隐藏会从画廊和历史中移除记录，但不删除本地文件；**显示已隐藏（N）** 可显示隐藏记录，隐藏卡片也可以恢复到画廊。永久删除会移除清单记录及其拥有的本地图像文件，范围仅限已配置的 `outputDir` 或 `$DSH_HOME/imaging`。其他目录中的文件或无法删除的文件会被跳过或报告，不会静默删除。DSH 预览副本在两种情况下都保留。

隐藏记录在文件被删除或被永久清除之前，仍计入 **本地图像存储**。使用 **显示已隐藏**，然后选择 **删除记录和文件** 可从 UI 中清除。

卡片还会显示提供商名称。如果记录的提供商与当前提供商不同，再次运行和编辑操作会被禁用，并显示说明，提示需要在设置中切换到哪个提供商。

画廊操作由 Host 直接调用当前提供商，不经过对话模型。每次成功运行都会由该提供商计费。如果记录包含 DSH 附件引用，预览使用 DSH 生成的小尺寸版本；较旧记录则加载原始文件。所有预览都通过需要身份验证的本地路由 `/imaging-rpc/image` 加载，不会公开文件。

### 插件页面设置

打开 **插件** 中的 `dsh-imaging-plugin` 页面。保存设置使用 DSH 配置编辑器；保存后插件会重新加载，正在进行的请求可能被中断。

**API 密钥** 字段独立且仅写入。**保存密钥** 通过 DSH `credentials.set` 将值保存到已配置的引用下，**清除已保存的密钥** 通过 `credentials.unset` 删除已保存值；这两个操作都不会重新加载插件。完整密钥永远不会显示——表单只显示是否可用，以及在 DSH 提供时显示掩码预览。保存会替换所有共享该引用的功能所使用的凭据；清除也会影响这些功能，并可能暴露环境回退。如果要更改提供商或凭据引用，请先保存设置，再为新引用输入密钥。

## 保存、隐私与费用

- 提示词、请求参数、`Authorization` 头中的密钥和本地输入图像只会发送到已配置的提供商端点。QwenCloud 接收以 `data:` URL 形式发送的本地图像；OpenAI 接收 multipart 文件。更改 `baseURL` 会将数据发往其他地址。
- API 密钥由 DSH 凭据库保存在 `apiKeyEnv` 指向的引用下。设置表单只通过需要身份验证的本地 Host 路由传递密钥，不会写入插件配置或历史记录。清除会删除该引用下已保存的值，并可能让环境回退生效。
- 如果在使用 QwenCloud 时于 `images` 中提供公开 URL，QwenCloud 会自行下载该资源。只使用可以披露给该提供商的地址；不要提供需要身份验证的私有地址。
- 原始输出图像字节使用唯一文件名保存到 `outputDir`，不会自动删除。通过画廊明确删除可以移除这些文件；隐藏记录或只删除历史记录会让文件继续保留在磁盘上。
- 本地文件写入失败时，图像仍可能以内联预览返回，并在结果中警告缺少本地副本。如果附件也无法创建，工具会返回带原因的错误。
- DSH 还会在 `$DSH_HOME/attachments` 中保存规范化副本作为附件。规范化可能改变对话中所显示副本的格式或尺寸。
- 历史清单包含提供商、提示词、参数、编辑来源的本地路径或 URL、结果路径、用量指标和警告。隐藏记录带有 `hidden` 标记。它不包含 API 密钥或 base64 数据。该文件可能包含私人描述和路径；请尽可能使用画廊的删除操作，或谨慎编辑对应行。移除清单行不会删除图像文件。
- 插件不发送遥测，不联系已配置图像提供商以外的其他服务；仅当服务返回 `url` 而不是 `base64` 时，下载临时结果图像地址。
- 每次成功的 `imaging_generate` 或 `imaging_edit` 请求——包括从画廊发起的操作——均由当前提供商按其价格计费。`imaging_status`、`imaging_models`、`imaging_history` 以及仅加载画廊都不会发出付费请求。
- 遇到 HTTP 429 时，插件最多重试 `rateLimitRetries` 次，遵守 `Retry-After` 响应头，并将等待时间限制为 30 秒。5xx 响应和超时不会自动重试，因为请求可能已经被接受并计费。

## 1.1.2 版本的限制

- 仅支持同步请求；未实现各提供商的异步模式。
- OpenAI Images 适配器由本地模拟服务器测试覆盖，未在当前工作区中使用真实 OpenAI API 调用。编辑和多张输入的支持情况取决于所选 OpenAI 模型或兼容网关。
- 通过 OpenAI 适配器编辑时需要本地图像文件；公开编辑 URL 仅由 QwenCloud 适配器支持。
- 历史记录的再次运行/编辑操作要求当前提供商与记录提供商一致。
- 画廊初始显示最近 20 条可见记录，并按需加载更早的分页。包含多张图像的记录通过缩略图、单图导航和查看器的比较网格提供所有可用图像；没有同步缩放/平移或像素差异比较。
- 0.3.0 之前创建的历史记录没有 DSH 附件引用，因此预览会加载原始文件，而不是较小版本。
- 删除按单条记录进行；没有多选或批量清理。已配置的 `outputDir` 和 `$DSH_HOME/imaging` 之外的文件会保留并报告。删除本地图像文件不会删除 DSH 预览副本，也不会阻止其他记录继续把同一文件作为编辑来源（那些记录会报告来源缺失）。
- 隐藏记录仍保留在清单中，并继续计入本地图像存储；使用 **显示已隐藏** 再选择 **删除记录和文件** 来释放空间。没有自动保留策略。
- 搜索仅覆盖提示词文本，不搜索图像内容、文件名、模型 id、来源路径或日期。目前没有排序选项、日期范围筛选或标签。
- **复制图像** 需要运行中的 Chromium/Electron 渲染器支持图像剪贴板，并且 DSH 窗口处于焦点状态；如果系统拒绝，请使用 **下载原始图像** 或 **在文件夹中显示**。下载位置由浏览器或 Electron 控制，不由插件决定。**在文件夹中显示** 是宿主端的桌面操作，因此在远程或无界面宿主上，它打开的是宿主文件管理器，而不是浏览器所在计算机的文件管理器。
- API 密钥输入框仅写入；永远不会显示完整已保存密钥。保存或清除会影响所有使用同一 DSH 凭据引用的功能。
- 5xx 错误和超时不会自动重试；只有 HTTP 429 会重试。
- 编辑基于提示词；不支持蒙版、本地局部重绘或专门的人脸保持模式。
- 历史仅包含从 0.2.0 开始执行的调用（这是首个带有清单的版本）；之前的图像不会自动导入。
- 编辑输入限制为 1–3 张图像，每张 10 MiB。QwenCloud 接受 JPEG、PNG、WEBP、GIF、BMP 和 TIFF 以及公开 URL；OpenAI 接受 PNG、JPEG 和 WEBP 本地文件。QwenCloud 公开 URL 必须可被 QwenCloud 访问。
- `imaging_status` 只检查凭据是否存在，不发起付费请求或连接测试。
- QwenCloud 专属参数不会出现在 OpenAI 工具 schema 中，直接调用时会被拒绝。`promptExtendMode` 和 `enableThinking` 仅适用于 `imaging_generate`。
- OpenAI 模型建议只是示例，不是实时模型目录；适配器接受任意非空模型 id，以便使用新模型和兼容网关。
- Host 或提供商 API 返回的技术错误消息以英语显示；界面标签和表单校验消息已翻译。

## 故障排查

| 现象 | 检查 |
|---|---|
| `keyReady: false` | 检查 DSH 是否在已配置的 `apiKeyEnv` 下保存密钥。默认值：QwenCloud 为 `QWENCLOUD_IMAGE_API_KEY`，OpenAI 为 `OPENAI_API_KEY`。 |
| HTTP 400、403 或 404 / 无法访问模型 | 提供商和区域、正确的模型 id、有权访问该模型的密钥；对于 QwenCloud，还要检查法兰克福区域和 **Global** 部署范围。 |
| HTTP 401 / 密钥无效或已过期 | `imaging_status` 仍可能显示 `keyReady: true`，因为它只检查凭据是否存在。请在 DSH 中更新 `apiKeyEnv` 引用的密钥，然后重试。 |
| `Provider "openai" does not support these arguments: ...` | 这些参数仅适用于 QwenCloud。请省略它们或切换回 QwenCloud。 |
| `OpenAI Images editing requires local image files` | 将 URL 下载到会话工作区、`outputDir`、`$DSH_HOME/imaging` 或 `$DSH_HOME/attachments`，然后传入本地路径。 |
| `This history entry was created with provider ...` | 在设置中切换到该记录的提供商，然后再重新运行或编辑。 |
| 选择 **隐藏记录，保留文件** 后本地图像存储没有下降 | 这是预期行为：隐藏会保留本地图像文件，所以它们仍计入存储。使用 **显示已隐藏**，再选择 **删除记录和文件**，或者手动删除文件。 |
| **删除记录和文件** 后仍有一些文件保留 | 文件位于已配置的 `outputDir` 和 `$DSH_HOME/imaging` 之外，或者无法删除；提示会报告数量。DSH 预览副本不会通过画廊删除。 |
| **复制图像** 失败或粘贴不出内容 | 在 DSH 窗口处于焦点时再次点击，并允许访问剪贴板；也可以改用 **下载原始图像** 或 **在文件夹中显示**。 |
| **在文件夹中显示** 没有反应 | 检查本地图像是否仍然存在，以及 DSH 是否运行在带文件管理器的桌面会话中。远程或无界面宿主无法在浏览器所在计算机上打开窗口。 |
| `Local reference image is outside the allowed image directories` | 将图像移入会话目录、`outputDir`、`$DSH_HOME/imaging` 或 `$DSH_HOME/attachments`。不要使用指向这些目录之外的符号链接。 |
| `Reference image exceeds the 10 MiB limit` 或格式错误 | 将文件缩小到 10 MiB 以内，并使用 JPEG、PNG、WEBP、GIF、BMP 或 TIFF。 |
| `model must be one of...`、`n must be...` 或 `size` 校验错误 | 上面列出的参数允许值和面积、比例限制。 |
| 对话中有图像，但没有本地文件 | 写入权限、磁盘剩余空间和 `outputDir` 路径；结果中的警告会给出原因。 |
| 文件已保存，但对话中没有内联预览 | 附件服务是否可用（`imaging_status` 中的 `inlinePreview`），以及结果中是否有附件错误警告。 |
| 重试后仍然 HTTP 429 | 减少并行调用数量或增大 `rateLimitRetries`；插件遵守 `Retry-After`，最多等待 30 秒。 |
| HTTP 5xx 或请求超时 | 增大 `timeoutMs` 或手动重试。插件不会自动重试这类请求。 |
| 更新后历史为空 | `imaging_history` 只显示 0.2.0 之后执行的操作；同时在 `imaging_status` 中检查历史文件是否可访问。 |
| 看不到 **图像** 面板或插件页面的设置区 | 检查同一 profile 中是否已启用 1.1.2 包，并在升级后刷新 DSH 页面。 |
| 无法在表单中保存设置 | 查看表单中的错误消息；`imaging_status` 中的 `configEditable` 必须为 `true`。也可以在 profile 的 `cordis.patch.yml` 中手动覆盖该行。 |
| 无法保存或清除 API 密钥 | 查看表单消息；当前 profile 必须可用凭据存储，且已配置的 `apiKeyEnv` 引用必须有效。 |
| 文件存在但画廊没有预览 | 刷新画廊，并检查清单中的路径在磁盘上是否仍存在；预览通过受保护的本地 DSH 路由加载。 |
| 新会话中看不到 `imaging_*` 工具 | 检查 **插件** 页面中同一 profile 下的包是否已启用、DSH 版本是否满足要求，以及 preset 是否提供工具。 |

## 开发

无 npm 依赖、无构建步骤。

```bash
npm test
npm run check
```

测试使用本地 HTTP 服务器，不会调用付费提供商 API。覆盖 QwenCloud 与 OpenAI Images（包括 JSON 生成和 multipart 编辑）、各提供商的工具 schema、允许的图像来源、历史分页和存储统计、提示词搜索及类型/提供商筛选、隐藏/恢复和永久删除、提供商不匹配处理、429 重试、5xx 响应、部分保存失败、画廊操作、RPC 路由、客户端 bundle 加载和词典完整性。

结构：

- `index.js`：Host 入口；提供商注册表、特定提供商的请求适配器、五个工具、校验、参考图像、文件和附件保存、历史清单、画廊操作服务，以及受保护的 RPC 路由。
- `client.js`：预构建客户端 bundle；**图像** 画廊、按提供商变化的设置表单和侧边栏图标，使用 DSH 提供的 React。
- `cordis.patch.yml`：默认插件行和配置。
- `CHANGELOG.md`：版本历史，也是 GitHub 发布说明的来源。
- `PUBLISHING.md`：npm 与 GitHub 发布检查清单。
- `.github/workflows/ci.yml`：在 GitHub 上运行测试和语法检查。
- `test/smoke.mjs`：使用 QwenCloud 和 OpenAI Images 本地 HTTP 服务器的单元和集成测试。
- `test/client.mjs`：客户端 bundle 加载、slot 注册和翻译完整性测试。
- `locale/en.json`、`locale/zh.json`：UI 中的插件元数据。
- `icon.svg`：插件图标。

## 许可证

MIT，见 [LICENSE](LICENSE)。
