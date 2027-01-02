# dsh-imaging-plugin

English | [中文](README.zh.md)

**Image generation and editing in DeepSeek Harness (DSH) with pluggable QwenCloud and OpenAI Images providers.**

Create images from text prompts and edit existing photos or illustrations directly in chat. The model calls `imaging_generate` or `imaging_edit`; results are saved locally, recorded in local history, and displayed in chat as images. You can also browse, rerun, and edit them from the **Imaging** gallery in the sidebar.

A community plugin for DSH. It is not an official DeepSeek, QwenCloud, or OpenAI project.

Version 1.1.2 keeps the DSH 0.4.0-rc.1 and 0.3.0-rc.5 compatibility from 1.1.1 and shows the full image inside gallery square tiles without cropping. The variant workflow from 1.1.0 is unchanged. The `imaging_*` tool names and core parameters, configuration field names and defaults, provider ids, and manifest reading are intended to remain backward compatible; breaking changes require a new major version. Internal RPC endpoints and UI presentation are not part of that compatibility promise.

## Screenshots

![Imaging gallery with full-frame letterboxed previews, prompt search, Generated and Edited filters, color-coded cards, and the local storage counter](https://raw.githubusercontent.com/rzakbrodalko/dsh-imaging-plugin/main/docs/screenshots/gallery.webp)

*Gallery — full-frame previews, prompt search, type filters, category cues, and local storage.*

![Image viewer showing Copy image, Show in folder, and Download original actions](https://raw.githubusercontent.com/rzakbrodalko/dsh-imaging-plugin/main/docs/screenshots/viewer.webp)

*Viewer — copy the original, reveal it in the file manager, or download it.*

## DSH Plugin listing

This project authorizes [DSH Plugin](https://dsh-plugin.org/) to list this repository and display its plugin information.

Marketplace category: **Tools & Capabilities** → **Network & API**.

## What it does

- **Pluggable image providers** — `qwencloud` (default) and `openai`. The active provider exposes only its supported parameters.
- **Chat generation** — `imaging_generate` creates an image from a text prompt when you ask for an illustration, drawing, or graphic.
- **Image editing** — `imaging_edit` changes an existing image according to an instruction, using 1–3 reference images.
- **Five tools** — `imaging_generate`, `imaging_edit`, `imaging_history`, `imaging_status`, and `imaging_models`. History, status, and model discovery do not create images or consume provider credits.
- **Local storage and preview** — original bytes are saved under `$DSH_HOME/imaging`, while a normalized copy returns as a DSH image attachment and is visible in chat.
- **History** — successful generations and edits are appended to `$DSH_HOME/imaging/manifest.jsonl`, including the provider that created them. `imaging_history` returns the newest records without calling a provider, supports offset pagination, and can include hidden records on request.
- **Sidebar gallery** — the **Imaging** entry opens the latest 20 history records with a preview, prompt, and metadata. **Load more** fetches older pages; multi-image records show all thumbnails and an in-app viewer. A card can copy the prompt, run the operation again, or edit any selected image in the record.
- **Storage counter and cleanup** — the gallery header shows local image storage size and file count. Each card has an explicit **Delete** action: hide the record while keeping local files (restorable from **Show hidden**), or permanently delete the record and its local image files. DSH preview copies are managed separately and remain.
- **Search and filters** — the gallery toolbar searches prompts case- and diacritic-insensitively (all whitespace-separated terms must match), filters by operation type and provider, and paginates the matching results. `imaging_history` accepts `query`, `kind`, and `provider`.
- **Settings in Plugins** — the `dsh-imaging-plugin` bundle page includes a form for the provider, endpoint, default model, credential reference, output directory, timeout, and HTTP 429 retry limit, plus a write-only API key field. Saving settings uses the DSH configuration editor and reloads the plugin; saving or clearing the key uses the DSH credential store without a reload.
- **DSH credentials** — each provider has its own default credential reference. Keys are never returned in tool output or stored in history or configuration.
- **Failure resilience** — HTTP 429 is retried a limited number of times. HTTP 5xx errors and timeouts are not retried automatically, avoiding the risk of double billing. A failed local file or attachment write does not remove access to the other copy of the result.
- **No npm dependencies** — the Host uses only Node.js built-ins and the client uses the React provided by DSH; there is no build step.
- **Two UI languages** — English and Chinese.

## Supported providers

| Provider id | Display name | Default base URL | Default model | Default key reference |
|---|---|---|---|---|
| `qwencloud` | QwenCloud Qwen Image 3.0 | `https://eu-central-1.maas.qwencloudapi.com/compatible-mode` | `qwen-image-3.0` (or `qwen-image-3.0-pro`) | `QWENCLOUD_IMAGE_API_KEY` |
| `openai` | OpenAI Images | `https://api.openai.com/v1` | `gpt-image-1` | `OPENAI_API_KEY` |

Provider-specific behavior:

- **QwenCloud** uses its OpenAI-compatible JSON image endpoint for both generation and editing. Editing sends `image` as a top-level field containing data URLs or public URLs, and accepts JPEG, PNG, WEBP, GIF, BMP, and TIFF references. It supports `negative`, `promptExtend`, `promptExtendMode`, `enableThinking`, `seed`, and `watermark`, up to 6 images per generation, and up to 3 reference images per edit.
- **OpenAI Images** sends JSON to `/images/generations` for generation and multipart form data to `/images/edits` for editing. Editing requires local reference files (URLs must be downloaded into an allowed directory first), accepts PNG, JPEG, and WEBP references, and sends `image` for one file or `image[]` for several. Qwen-only parameters are absent from its tool schema. Model support for editing and multiple inputs depends on the selected OpenAI model or compatible gateway.
- The provider is selected explicitly by id; the plugin does not guess it from the base URL. A custom base URL can point at an OpenAI-compatible gateway for the `openai` adapter.

For QwenCloud, the default Frankfurt endpoint is `https://eu-central-1.maas.qwencloudapi.com/compatible-mode/v1/images/generations`; Qwen Image 3.0 requires a QwenCloud workspace with the **Global** deployment scope. It is not offered in the EU-only scope.

## Requirements

- DeepSeek Harness `^0.3.0-rc.5 || ^0.4.0-rc.1` (prepared and verified on `0.3.0-rc.5`; compatibility verified on `0.4.0-rc.1`).
- Node.js 20 or newer.
- Account and API key for the provider you select:
  - QwenCloud: a paid key created in the Frankfurt region (`eu-central-1`) and a workspace with the **Global** deployment scope.
  - OpenAI Images: an OpenAI API key (or an API key for an OpenAI-compatible gateway) and access to the selected model.
- For QwenCloud's default configuration: a DSH credential stored under `QWENCLOUD_IMAGE_API_KEY`.

## Installation

### From npm

Install the package through **Plugins → Add plugin** and use the package spec:

```text
dsh-imaging-plugin@1.1.2
```

The equivalent agent operation is `plugin_manager` with `action: "install_bundle"` and that spec as `target`. Installation is profile-wide and survives restart.

### From the DSH CLI

Install from npm with one command:

```bash
dsh plugin --profile web add dsh-imaging-plugin
```

The package is also available as `dsh-imaging-plugin@1.1.2` when an exact version is required. In Desktop, use **Plugins → Add plugin**; the package is published to npm.

### From GitHub

To track a specific commit or fork, install a commit-pinned Git spec:

```text
git+https://github.com/rzakbrodalko/dsh-imaging-plugin.git#<full 40-character commit>
```

Use a full commit, not a branch or tag, so DSH can update the bundle later. The repository root is the package.

### Local development

Install the checkout as a local bundle through **Plugins → Add plugin**, or use `plugin_manager` with the absolute directory path as `target`:

```text
plugin_manager(action="install_bundle", target="C:\\Users\\rzakb\\Workspace\\dsh-imaging-plugin")
```

A linked install reads the files in place and works across the whole DSH profile, including after a restart. After changing Host code, reload the plugin row or restart DSH.

## Configuration

The package defaults to the QwenCloud provider:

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

| Field | Default | Meaning |
|---|---|---|
| `provider` | `qwencloud` | Image provider id: `qwencloud` or `openai`. |
| `baseURL` | provider default from the table above | Provider API base URL. It may include `/v1` or omit it; full generation/edit URLs are accepted and normalized. |
| `model` | provider default from the table above | Default model. QwenCloud accepts `qwen-image-3.0` or `qwen-image-3.0-pro`; OpenAI accepts any non-empty model id and suggests a list in the form. |
| `apiKeyEnv` | provider default from the table above | DSH credential reference name. |
| `outputDir` | `$DSH_HOME/imaging` | Directory for original images. |
| `timeoutMs` | `600000` | Per-request timeout in ms, from 1000 to 3600000. |
| `rateLimitRetries` | `2` | Number of retries for HTTP 429 only, from 0 to 5. |

The configuration has no field for a literal API key. Use the write-only API key field on the plugin settings page, or store the key in DSH credentials directly. Changing the key takes effect on the next tool call without a restart.

The default QwenCloud reference is dedicated to this plugin (`QWENCLOUD_IMAGE_API_KEY`) and does not have to match the QwenCloud chat provider. The `openai` adapter defaults to `OPENAI_API_KEY`. Versions before 0.3.2 used `QWENCLOUD_API_KEY` for QwenCloud; that stored credential is left untouched. After upgrading an existing install, either enter the key for the dedicated reference on the settings page or set `apiKeyEnv` to `QWENCLOUD_API_KEY` if you intentionally want to share it.

In version 1.1.2, open **Plugins**, select the `dsh-imaging-plugin` package, and use the settings form. It changes the provider, endpoint, default model, credential reference, output directory, timeout, and HTTP 429 retry limit, and includes a write-only API key field. Changing the provider resets the base URL, model, and credential reference to that provider's defaults; review them before saving. Saving settings goes through the DSH configuration editor and reloads the plugin. Saving or clearing the API key goes through the DSH credentials service under the configured reference; it does not reload the plugin, and the full stored key is never returned.

You can also change the provider and other fields manually by adding an entry in `$DSH_HOME/profiles/<profile>/cordis.patch.yml` that overrides `id: dsh-imaging` with a complete configuration — an override replaces the entire configuration of that row. For example:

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

For an OpenAI Images configuration, use `provider: openai`, `baseURL: https://api.openai.com/v1`, `model: gpt-image-1`, and `apiKeyEnv: OPENAI_API_KEY`.

Never put an API key in the configuration file. Changing `outputDir` does not move older files or history records.

## Usage

### Generation

Ask in ordinary language in the chat:

```text
Generate an image: a small bakery in Frankfurt at sunrise, warm window light, film photography.
```

With the default QwenCloud provider, the model calls:

```text
imaging_generate({
  prompt: "a small bakery in Frankfurt at sunrise, warm window light, film photography",
  model: "qwen-image-3.0-pro",
  size: "1024x1024",
  n: 1,
  negative: "blur, watermark",
  promptExtend: true,
  promptExtendMode: "direct",
  enableThinking: true,
  seed: 7,
  watermark: false,
  name: "bakery"
})
```

`imaging_generate` accepts these common parameters:

- `prompt` — required, non-empty image description;
- `model` — model id; QwenCloud accepts `qwen-image-3.0` or `qwen-image-3.0-pro`, while OpenAI accepts a configured/custom model id;
- `size` — `WIDTHxHEIGHT` with `x` or `*` as the separator, or `auto`; default `1024x1024`, total area from 262,144 to 4,194,304 pixels, aspect ratio from 1:8 to 8:1. This is a broad plugin-side check; a provider or model may accept a narrower set of sizes;
- `n` — number of images from 1 to 6, default 1;
- `name` — optional filename prefix, sanitized.

With QwenCloud, the following parameters are also available:

- `negative` — optional negative prompt;
- `promptExtend` — whether the service may rewrite the prompt; the service default applies when omitted;
- `promptExtendMode` — `direct` directly rewrites the prompt; `agent` uses agentic prompt enhancement and applies to text-to-image generation only;
- `enableThinking` — whether the service may use thinking mode; effective only with `promptExtend: true`;
- `seed` — optional seed from 0 to 2147483647;
- `watermark` — whether to add a watermark; the service default applies when omitted.

With OpenAI Images, only the common parameters are exposed; passing a QwenCloud-only parameter returns a provider-not-supported error.

### Image editing

Point to an image and describe the change, for example:

```text
Edit images/bakery.png: change day to night, add warm light in the windows, and keep the composition.
```

With the default QwenCloud provider, the model calls:

```text
imaging_edit({
  prompt: "change day to night, add warm light in the windows, and keep the composition",
  images: ["C:\\images\\bakery.png"],
  model: "qwen-image-3.0",
  size: "1024x1024",
  n: 1,
  seed: 42,
  name: "night-bakery"
})
```

`imaging_edit` accepts the common parameters (`prompt`, `model`, `size`, `n`, `name`) plus provider-specific parameters, and:

- `images` — an array of 1–3 input images. For QwenCloud, each item may be a local path or a public `http(s)://` URL. For OpenAI Images, each item must be a local path; download remote images into an allowed directory first.
- For QwenCloud, Qwen-only parameters (`negative`, `promptExtend`, `seed`, `watermark`) are also accepted. `promptExtendMode` and `enableThinking` apply to `imaging_generate` only.

Local paths must point to a file in one of the allowed directories:

- the current session working directory;
- the configured `outputDir`;
- `$DSH_HOME/imaging`;
- `$DSH_HOME/attachments`.

QwenCloud accepts JPEG, PNG, WEBP, GIF, BMP, and TIFF references; OpenAI Images accepts PNG, JPEG, and WEBP. Each reference is limited to 10 MiB. Relative paths resolve against the session directory. DSH normalizes chat attachments, but this plugin reads the specified source file unchanged.

### OpenAI Images provider

Set **Provider** to `OpenAI Images` in the settings form (or `provider: openai` in configuration). The defaults become:

```text
baseURL:    https://api.openai.com/v1
model:      gpt-image-1
apiKeyEnv:  OPENAI_API_KEY
```

The model field is free-form so compatible gateways and newer model ids can be used; the form suggests `gpt-image-1`, `gpt-image-1-mini`, `dall-e-3`, and `dall-e-2`. Check that the selected model supports the requested operation (for example, editing and multiple inputs are model-dependent). The plugin applies the broad size check described above; for example, `gpt-image-1` commonly accepts `auto`, `1024x1024`, `1024x1536`, and `1536x1024`, but this adapter does not enforce a model-specific closed list.

Generation sends JSON to `/images/generations`. Editing sends multipart form data to `/images/edits`, with `image` for one local file or `image[]` for multiple local files. The adapter expects an OpenAI Images-style response containing `data[].b64_json` or `data[].url`; URL results are downloaded locally. All generated and edited images still become local files, DSH attachments, history records, and gallery cards.

### History, status, and models

```text
imaging_history({ limit: 10, offset: 0, query: "choinka", kind: "generate", provider: "qwencloud" })
```

Returns the newest records from `$DSH_HOME/imaging/manifest.jsonl`: operation kind, provider, prompt, model, parameters, image paths, edit sources, and whether the file still exists. `limit` ranges from 1 to 50, default 10; `offset` skips newest records for later pages; `includeHidden: true` includes records hidden from the gallery. The response also contains `offset`, `limit`, `hasMore`, `hiddenCount`, `manifestTotal`, `storage` (local image file count and bytes), `providers`, and the applied `query`, `kind`, and `provider`.

`query` searches prompt text: matching ignores case and Latin diacritics (so `swieta` matches `święta`), and every whitespace-separated term must occur in the prompt. The query is limited to 200 characters. `kind` accepts `generate`, `edit`, or `all`; `provider` accepts a configured provider id or `all`. History records contain neither the API key nor base64 image data.

The gallery's **Generate again**, **Run edit again**, and editing actions require the record's provider to match the current provider. Legacy records without a provider field are treated as QwenCloud. Switch the provider in settings to rerun an entry created with another provider.

Check the backend without generating an image:

```text
imaging_status
```

The result shows the provider, endpoints, model, output directory, history file, timeout, 429 retry count, capabilities, image limits, whether the key is available (`keyReady`), and its source type. It never contains the key value.

List the configured provider's model options and capabilities:

```text
imaging_models
```

### Sidebar gallery

Select **Imaging** in the left sidebar. The gallery loads the latest 20 visible manifest records and the current backend status. **Load more** fetches the next page of older records; **Refresh** resets to the first page, and returning to the DSH window refreshes the view automatically.

The header shows **Local image storage** — the total size and count of local image files referenced by the manifest, including hidden records. DSH preview copies are managed separately and are not included in that counter.

The toolbar above the gallery has a **Search** field (placeholder `Search prompts…`) with **Clear search**, plus **Type** and conditional **Provider** filters. Search is case- and diacritic-insensitive; whitespace-separated terms must all match, so `swieta choinka` finds “Święta choinka”. Results refresh shortly after typing, support **Load more**, and report the number of matching records. **Type** filters Generated or Edited records; **Provider** appears when the history contains more than one provider. **Clear search** removes only the text query, while the no-match state offers **Clear filters** for the search and both filters. Search and filters apply before the hidden-record rule: with **Show hidden** enabled, matching hidden records are listed and counted as well.

Each card shows a preview of the first available image of the record (with a count when there are more results), the operation kind, date, model, size, and prompt. When a record has multiple images, a thumbnail strip shows every available result. Click the main preview or any thumbnail to open the original image in the in-app viewer; use the previous/next controls or the Left/Right arrow keys to move between images, and close it with Escape, the close button, or a click outside the image.

Main previews, thumbnail strips, and the **Source image** chooser fit the whole image inside their square frames (letterboxing when needed) instead of cropping it. The original aspect ratio and composition stay visible in the gallery; artwork is never stretched or cropped for a tile.

When a record has multiple available images, **Compare variants** switches the viewer to a responsive grid of all variants, each labelled with its position. Pick a tile to open that image in the single-image view; Escape leaves compare mode before closing the viewer. In compare mode, each tile has its own **Edit this image** button, and the single-image toolbar has **Edit this image** for the displayed image; both open the edit form with that variant selected.

The viewer toolbar offers **Copy image**, **Show in folder**, and **Download original**. **Copy image** puts the original image on the system clipboard so it can be pasted into WhatsApp, Messenger, Teams, or another app; non-PNG images are converted to PNG first. **Show in folder** opens the host file manager with the saved file selected (on Linux it opens the containing folder). **Download original** saves the original through the browser download flow. The protected `imaging-rpc/image` address itself is not shareable outside DSH.

Successful copy/download actions — including **Copy prompt** in the gallery — briefly replace the pressed button label (`✓ Copied` or `Download started`, about 1.8 seconds) and announce the result to screen readers; they do not add a separate success banner. Errors remain visible as alerts.

Cards carry a subtle category accent: **Generated** records use a warm amber wash and **Edited** records use a cool teal wash. The tint appears in the card surface, the kind badge, a thin divider above the metadata, and the **Reference images** chip; the image itself is never tinted. The **Type** filter uses matching dots and selected-state washes. Accents are mixed with DSH theme surface tokens so they follow the active theme; the text labels remain the primary signal.

Available actions:

- **Copy prompt** — copies the prompt to the clipboard and briefly changes the button to **✓ Copied** (about 1.8 seconds), matching **Copy image** in the viewer.
- **Generate again** or **Run edit again** — reruns the record's prompt and settings when the current provider matches. The saved seed is not carried over, so a new variation is created; the result is added to history and the gallery.
- **Edit this image** — expands an instruction field and, for multi-image records, a **Source image** row. Pick any available variant there, or start from the image displayed in the viewer / a variant's compare tile; the chosen image is sent to the provider for the new edit. The edit form defaults to the first available image until you select another.
- **Delete** — opens two explicit choices: **Hide record, keep files** or **Delete record and files**. Both apply only to that record. Hiding removes it from the gallery and history without deleting local files; the **Show hidden (N)** control reveals hidden records, and hidden cards can be restored to the gallery. Permanently deleting removes the manifest record and the local image files it owns inside the configured `outputDir` or `$DSH_HOME/imaging`. Files outside those directories, or files that cannot be removed, are skipped or reported instead of being deleted silently. DSH preview copies are not removed either way.

Hidden records keep counting toward **Local image storage** until their files are removed or permanently deleted. Use **Show hidden** and then **Delete record and files** to remove them from the UI.

Cards also show the provider label. When an entry was created by a different provider than the active one, rerun and edit actions are disabled and a visible note explains which provider to switch to in settings.

Gallery actions call the active provider directly through the Host, without the chat model. Every successful run is billed by that provider. If a record has a DSH attachment reference, its preview uses the smaller variant generated by DSH; older records load the original file. All previews are fetched through the authenticated local route `/imaging-rpc/image`; files are not publicly served.

### Settings in Plugins

Open the `dsh-imaging-plugin` page under **Plugins**. Saving settings uses the DSH configuration editor; after saving, the plugin reloads, so an active request may be interrupted.

The **API key** field is separate and write-only. **Save key** stores the value through DSH `credentials.set` under the configured reference, and **Clear stored key** removes the stored value through `credentials.unset`; neither action reloads the plugin. The full key is never displayed — the form shows availability and, when DSH provides one, a masked preview. Saving replaces the credential used by every feature that shares the reference; clearing affects those features too and may reveal an environment fallback. If you change the provider or credential reference, save the settings first and then enter the key for the new reference.

## Storage, privacy, and cost

- Prompts, request parameters, the key in the `Authorization` header, and local input images are sent only to the configured provider endpoint. QwenCloud receives local images as `data:` URLs; OpenAI receives them as multipart files. Changing `baseURL` sends data to a different address.
- The API key is stored by the DSH credential store under the reference in `apiKeyEnv`. The settings form sends it only over the authenticated local Host route and never writes it to plugin configuration or history. Clearing removes the stored value under that reference and may make an environment fallback active again.
- If you supply a public URL in `images` while using QwenCloud, QwenCloud downloads that resource itself. Use only addresses that may be disclosed to the provider; do not provide private addresses requiring authorization.
- Original output image bytes are saved under `outputDir` with a unique filename; files are not deleted automatically. Explicit gallery deletion can remove them; hiding a record or deleting only its history entry leaves them on disk.
- If the local file write fails, the image may still return as an inline preview with a warning about the missing local copy. When creating an attachment also fails, the tool returns an error with the reason.
- DSH also stores a normalized copy as an attachment under `$DSH_HOME/attachments`. Normalization may change the format or dimensions of the copy displayed in chat.
- The history manifest contains provider, prompt, parameters, local paths or URLs of edit sources, result paths, usage metrics, and warnings. Hidden records carry a `hidden` flag. It contains no API key or base64 data. The file may contain private descriptions and paths; use the gallery deletion actions where possible, or edit its lines carefully. Removing a manifest line does not delete image files.
- The plugin sends no telemetry and contacts no service other than the configured image provider, plus downloading a temporary result image URL if the service returns `url` instead of `base64`.
- Every successful `imaging_generate` or `imaging_edit` request — including one started from the gallery — is billed by the active provider according to its pricing. `imaging_status`, `imaging_models`, `imaging_history`, and merely loading the gallery make no paid requests.
- After HTTP 429 the plugin may retry up to `rateLimitRetries` times, obeying `Retry-After` and limiting the wait to 30 seconds. HTTP 5xx responses and timeouts are not retried automatically because the request may already have been accepted and billed.

## Limitations of version 1.1.2

- Synchronous requests only; asynchronous provider modes are not implemented.
- The OpenAI Images adapter is covered by local mock-server tests, not by a live OpenAI API call in this workspace. Model-specific support for editing and multiple inputs depends on the selected OpenAI model or compatible gateway.
- Editing through the OpenAI adapter requires local image files; public edit URLs are supported only by the QwenCloud adapter.
- History rerun/edit actions require the active provider to match the record's provider.
- The gallery starts with the latest 20 visible records and loads older pages on demand. Multi-image records expose every available image through thumbnails, single-image navigation, and the viewer's compare grid; there is no synchronized zoom/pan or pixel-diff comparison.
- Records created before 0.3.0 have no DSH attachment reference, so their preview loads the original file rather than the smaller variant.
- Deletion is per record; there is no multiselect or bulk cleanup. Files outside the configured `outputDir` and `$DSH_HOME/imaging` are left in place and reported. Deleting local image files does not delete DSH preview copies or break other records that point at the same file as an edit source (those records will report the missing source).
- Hidden records remain in the manifest and continue to count toward local image storage; use **Show hidden** then **Delete record and files** to reclaim that space. There is no automatic retention policy.
- Search covers prompt text only — not image contents, filenames, model ids, source paths, or dates. There are no sorting options, date-range filters, or tags yet.
- **Copy image** needs image clipboard support from the running Chromium/Electron renderer and a focused DSH window; if the system denies it, use **Download original** or **Show in folder**. The download destination is controlled by the browser or Electron, not by this plugin. **Show in folder** is a host-side desktop action, so on a remote or headless host it opens that host's file manager, not the browser machine's.
- The API key field is write-only; the full stored key is never displayed. Saving or clearing it applies to every feature that uses the same DSH credential reference.
- No automatic retries for HTTP 5xx errors or timeouts; only HTTP 429 is retried.
- Editing is prompt-based; there are no masks, local inpainting, or a dedicated face-preservation mode.
- History covers only calls made since version 0.2.0 (the first version with a manifest); earlier images are not imported automatically.
- Edit input is limited to 1–3 images of up to 10 MiB each. QwenCloud accepts JPEG, PNG, WEBP, GIF, BMP, and TIFF and public URLs; OpenAI accepts PNG, JPEG, and WEBP local files. QwenCloud public URLs must be reachable by QwenCloud.
- `imaging_status` checks credential presence only; it makes no paid request and performs no connection test.
- QwenCloud-only parameters are hidden from the OpenAI tool schema and rejected if called directly. `promptExtendMode` and `enableThinking` apply to `imaging_generate` only.
- OpenAI model suggestions are examples, not a live model catalog; any non-empty model id is accepted so newer models and compatible gateways can be used.
- Technical error messages returned by the Host or a provider API are displayed in English; UI labels and form validation messages are translated.

## Troubleshooting

| Symptom | Check |
|---|---|
| `keyReady: false` | Whether DSH stores a key under the configured `apiKeyEnv`. Defaults: `QWENCLOUD_IMAGE_API_KEY` for QwenCloud and `OPENAI_API_KEY` for OpenAI. |
| HTTP 400, 403, or 404 / no model access | Provider and region, correct model id, a key with access to that model, and for QwenCloud the Frankfurt region and **Global** deployment scope. |
| HTTP 401 / invalid or expired key | `imaging_status` may still show `keyReady: true` because it only checks credential presence. Update the key referenced by `apiKeyEnv` in DSH and retry. |
| `Provider "openai" does not support these arguments: ...` | Those parameters are QwenCloud-only. Omit them or switch the provider back to QwenCloud. |
| `OpenAI Images editing requires local image files` | Download the URL into the session workspace, `outputDir`, `$DSH_HOME/imaging`, or `$DSH_HOME/attachments` and pass the local path. |
| `This history entry was created with provider ...` | Switch the provider in settings to the entry's provider before rerunning or editing it. |
| Local image storage does not drop after **Hide record, keep files** | Expected: hiding keeps local image files, so they still count toward the counter. Use **Show hidden**, then **Delete record and files**, or remove the files manually. |
| **Delete record and files** left some files behind | The file is outside the configured `outputDir` and `$DSH_HOME/imaging`, or could not be removed; the notice reports how many. DSH preview copies are not removed by gallery deletion. |
| **Copy image** fails or pastes nothing | Click it with the DSH window focused and allow clipboard access; use **Download original** or **Show in folder** as a fallback. |
| **Show in folder** opens nothing | Check that the local image still exists and that DSH is running on a desktop session with a file manager. A remote or headless host cannot open a window on the browser machine. |
| `Local reference image is outside the allowed image directories` | Move the image into the session directory, `outputDir`, `$DSH_HOME/imaging`, or `$DSH_HOME/attachments`. Do not use a symlink pointing outside those directories. |
| `Reference image exceeds the 10 MiB limit` or a format error | Reduce the file to 10 MiB and use JPEG, PNG, WEBP, GIF, BMP, or TIFF. |
| `model must be one of...`, `n must be...`, or a `size` error | The allowed parameter values and area/aspect limits described above. |
| The image is in chat but there is no local file | Write permissions, free disk space, and the `outputDir` path; the result contains a warning with the reason. |
| The file is on disk but there is no inline preview in chat | Whether the attachment service is available (`inlinePreview` in `imaging_status`) and whether the result contains an attachment warning. |
| HTTP 429 persists after retries | Reduce concurrent calls or raise `rateLimitRetries`; the plugin obeys `Retry-After` for up to 30 seconds. |
| HTTP 5xx or request timeout | Increase `timeoutMs` or retry manually. The plugin does not retry those requests automatically. |
| Empty history after an upgrade | `imaging_history` shows only operations stored since 0.2.0; also check access to the history file in `imaging_status`. |
| The **Imaging** panel or the settings section is missing | Check that the 1.1.2 package is enabled in the same profile and refresh the DSH page after updating. |
| Settings could not be saved from the form | Read the form message; `configEditable` in `imaging_status` must be `true`. You can also override the row manually in the profile's `cordis.patch.yml`. |
| API key could not be saved or cleared | Read the form message; credential storage must be available in the current profile and the configured `apiKeyEnv` reference must be valid. |
| The gallery has no preview although the file exists | Refresh the gallery and check that the file still exists at the path in the manifest; previews use the protected local DSH route. |
| No `imaging_*` tools in a new session | Whether the package is enabled under **Plugins** in the same profile, whether the DSH version meets the requirement, and whether the preset exposes tools. |

## Development

No npm dependencies and no build step.

```bash
npm test
npm run check
```

Tests use local HTTP servers and never call a paid provider API. They cover QwenCloud and OpenAI Images (including JSON generation and multipart edits), provider-specific tool schemas, allowed image sources, history pagination and storage accounting, prompt search and kind/provider filters, hide/restore and permanent deletion, provider mismatch handling, HTTP 429 retries, 5xx responses, partial save failures, gallery actions, the RPC route, client bundle loading, and dictionary completeness.

Structure:

- `index.js` — Host entry: provider registry, provider-specific request adapters, five tools, validation, reference images, file and attachment storage, history manifest, gallery action service, and the protected RPC route.
- `client.js` — prebuilt client bundle: **Imaging** gallery, provider-aware settings form, and panel icon; uses React provided by DSH.
- `cordis.patch.yml` — default plugin row and configuration.
- `CHANGELOG.md` — release history and the source for GitHub release notes.
- `PUBLISHING.md` — the npm and GitHub release checklist.
- `.github/workflows/ci.yml` — tests and syntax checks on GitHub.
- `test/smoke.mjs` — unit and integration tests with local HTTP servers for QwenCloud and OpenAI Images.
- `test/client.mjs` — client bundle loading, slot registration, and translation completeness tests.
- `locale/en.json`, `locale/zh.json` — plugin UI metadata.
- `icon.svg` — plugin icon.

## Chinese documentation

A full Chinese README is available in [README.zh.md](README.zh.md).

## License

MIT. See [LICENSE](LICENSE).
