# dsh-imaging-plugin

English | [中文](README.zh.md)

**Image generation and editing in DeepSeek Harness (DSH) through QwenCloud Qwen Image 3.0.**

Create images from text prompts and edit existing photos or illustrations directly in chat. The model calls `imaging_generate` or `imaging_edit`; results are saved locally, recorded in local history, and displayed in chat as images. You can also browse, rerun, and edit them from the **Imaging** gallery in the sidebar.

A community plugin for DSH. It is not an official DeepSeek or QwenCloud project.

## What it does

- **Chat generation** — `imaging_generate` creates an image from a text prompt when you ask for an illustration, drawing, or graphic.
- **Image editing** — `imaging_edit` changes an existing image according to an instruction. It accepts 1–3 input images: local files or public URLs.
- **Five tools** — `imaging_generate`, `imaging_edit`, `imaging_history`, `imaging_status`, and `imaging_models`. History, status, and the model list do not create images or consume QwenCloud credits.
- **Two models** — `qwen-image-3.0` (the default standard model) and `qwen-image-3.0-pro` (higher quality at a higher cost).
- **Local storage and preview** — original bytes are saved under `$DSH_HOME/imaging`, while a normalized copy returns as a DSH image attachment and is visible in chat.
- **History** — successful generations and edits are appended to `$DSH_HOME/imaging/manifest.jsonl`; `imaging_history` returns the newest records without calling the API.
- **Sidebar gallery** — the **Imaging** entry opens the latest 20 history records with a preview, prompt, and metadata. A card can copy the prompt, run the operation again, or edit the first image of the record.
- **Settings in Plugins** — the `dsh-imaging-plugin` bundle page includes a form for the endpoint, default model, credential reference, output directory, timeout, and HTTP 429 retry limit, plus a write-only API key field. Saving settings uses the DSH configuration editor and reloads the plugin; saving or clearing the key uses the DSH credential store without a reload.
- **Quality controls** — `imaging_generate` supports `promptExtendMode` (`direct`/`agent`) and `enableThinking`; both image tools accept size, image count, negative prompt, seed, and watermark.
- **DSH credentials** — the key is resolved for each call from the DSH credential store as `QWENCLOUD_IMAGE_API_KEY`; the reference name can be changed in configuration, and the settings form can replace or clear the stored value. The key is never returned in tool output or stored in history or configuration.
- **Failure resilience** — HTTP 429 is retried a limited number of times. HTTP 5xx errors and timeouts are not retried automatically, avoiding the risk of double billing. A failed local file or attachment write does not remove access to the other copy of the result.
- **No npm dependencies** — the Host uses only Node.js built-ins and the client uses the React provided by DSH; there is no build step.
- **Two UI languages** — English and Chinese.

The default endpoint is `https://eu-central-1.maas.qwencloudapi.com/compatible-mode/v1/images/generations` (Frankfurt). Qwen Image 3.0 is available in a QwenCloud workspace with the **Global** deployment scope; it is not offered in the EU-only scope.

## Requirements

- DeepSeek Harness `^0.3.0-rc.5` (prepared and verified on `0.3.0-rc.5`).
- Node.js 20 or newer.
- A paid QwenCloud API key created in the Frankfurt region (`eu-central-1`).
- A QwenCloud workspace in the Frankfurt region with the **Global** deployment scope.
- For the default configuration: a DSH credential stored under `QWENCLOUD_IMAGE_API_KEY`.

## Installation

### From GitHub

To track a specific commit or fork, install a Git spec with the full commit hash:

```text
git+https://github.com/rzakbrodalko/dsh-imaging-plugin.git#<full 40-character commit>
```

Use a full commit rather than a branch or tag so DSH can update the package later. The repository root is the package root. The package is not yet published to npm.

### Local development

Install the checkout as a local bundle through **Plugins → Add plugin**, or use `plugin_manager` with the absolute directory path as `target`:

```text
plugin_manager(action="install_bundle", target="C:\\Users\\rzakb\\Workspace\\dsh-imaging-plugin")
```

A linked install reads the files in place and works across the whole DSH profile, including after a restart. After changing Host code, reload the plugin row or restart DSH.

## Configuration

The package defaults to:

```yaml
- insert:
    - id: dsh-imaging
      name: 'dsh-imaging-plugin'
      config:
        baseURL: https://eu-central-1.maas.qwencloudapi.com/compatible-mode
        model: qwen-image-3.0
        apiKeyEnv: QWENCLOUD_IMAGE_API_KEY
        timeoutMs: 600000
        rateLimitRetries: 2
```

| Field | Default | Meaning |
|---|---|---|
| `baseURL` | Frankfurt endpoint above | OpenAI-compatible API base URL. It may include `/v1` or omit it; the full `/v1/images/generations` URL is also accepted. |
| `model` | `qwen-image-3.0` | Default model: `qwen-image-3.0` or `qwen-image-3.0-pro`. |
| `apiKeyEnv` | `QWENCLOUD_IMAGE_API_KEY` | DSH credential reference name. |
| `outputDir` | `$DSH_HOME/imaging` | Directory for original images. |
| `timeoutMs` | `600000` | Per-request timeout in ms, from 1000 to 3600000. |
| `rateLimitRetries` | `2` | Number of retries for HTTP 429 only, from 0 to 5. |

The configuration has no field for a literal API key. Use the write-only API key field on the plugin settings page, or store the key in DSH credentials directly. Changing the key takes effect on the next tool call without a restart. If the QwenCloud provider uses a different credential reference, set it in `apiKeyEnv`.

The default reference is dedicated to this plugin (`QWENCLOUD_IMAGE_API_KEY`) and does not have to match the QwenCloud chat provider. Versions before 0.3.2 used `QWENCLOUD_API_KEY`; that stored credential is left untouched. After upgrading an existing install, either enter the key for the dedicated reference on the settings page or set `apiKeyEnv` to `QWENCLOUD_API_KEY` if you intentionally want to share it.

In version 0.3.2, open **Plugins**, select the `dsh-imaging-plugin` package, and use the settings form. It changes the endpoint, default model, credential reference, output directory, timeout, and HTTP 429 retry limit, and includes a write-only API key field. Saving settings goes through the DSH configuration editor and reloads the plugin. Saving or clearing the API key goes through the DSH credentials service under the configured reference; it does not reload the plugin, and the full stored key is never returned.

You can also change the endpoint, model, or other fields manually by adding an entry in `$DSH_HOME/profiles/<profile>/cordis.patch.yml` that overrides `id: dsh-imaging` with a complete configuration — an override replaces the entire configuration of that row. For example:

```yaml
- id: dsh-imaging
  name: dsh-imaging-plugin
  config:
    baseURL: https://eu-central-1.maas.qwencloudapi.com/compatible-mode
    model: qwen-image-3.0-pro
    apiKeyEnv: QWENCLOUD_IMAGE_API_KEY
    timeoutMs: 600000
    rateLimitRetries: 2
```

Never put an API key in the configuration file. Changing `outputDir` does not move older files or history records.

## Usage

### Generation

Ask in ordinary language in the chat:

```text
Generate an image: a small bakery in Frankfurt at sunrise, warm window light, film photography.
```

The model calls:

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

`imaging_generate` accepts:

- `prompt` — required, non-empty image description;
- `model` — `qwen-image-3.0` or `qwen-image-3.0-pro`;
- `size` — `WIDTHxHEIGHT` with `x` or `*` as the separator, or `auto`; default `1024x1024`, total area from 262,144 to 4,194,304 pixels, aspect ratio from 1:8 to 8:1;
- `n` — number of images from 1 to 6, default 1;
- `negative` — optional negative prompt;
- `promptExtend` — whether the service may rewrite the prompt; the service default applies when omitted;
- `promptExtendMode` — `direct` directly rewrites the prompt; `agent` uses agentic prompt enhancement and applies to text-to-image generation only;
- `enableThinking` — whether the service may use thinking mode; effective only with `promptExtend: true`;
- `seed` — optional seed from 0 to 2147483647;
- `watermark` — whether to add a watermark; the service default applies when omitted;
- `name` — optional filename prefix, sanitized.

### Image editing

Point to an image and describe the change, for example:

```text
Edit images/bakery.png: change day to night, add warm light in the windows, and keep the composition.
```

The model calls:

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

`imaging_edit` accepts the same parameters as `imaging_generate`, except `promptExtendMode` and `enableThinking`, plus:

- `images` — an array of 1–3 input images; each item is a local path or a public `http(s)://` URL.

Local paths must point to a file in one of the allowed directories:

- the current session working directory;
- the configured `outputDir`;
- `$DSH_HOME/imaging`;
- `$DSH_HOME/attachments`.

Supported formats are JPEG, PNG, WEBP, GIF, BMP, and TIFF, up to 10 MiB per image. Relative paths resolve against the session directory. DSH normalizes chat attachments, but this plugin reads the specified source file unchanged.

### History, status, and models

```text
imaging_history({ limit: 10 })
```

Returns the newest records from `$DSH_HOME/imaging/manifest.jsonl`: operation kind, prompt, model, parameters, image paths, edit sources, and whether the file still exists. `limit` ranges from 1 to 50, default 10. History records contain neither the API key nor base64 image data.

Check the backend without generating an image:

```text
imaging_status
```

The result shows the endpoint, region, model, output directory, history file, timeout, 429 retry count, image limits, whether the key is available (`keyReady`), and its source type. It never contains the key value.

List models:

```text
imaging_models
```

### Sidebar gallery

Select **Imaging** in the left sidebar. The gallery loads the latest 20 manifest records and the current backend status; **Refresh** reloads them, and returning to the DSH window refreshes the view automatically.

Each card shows a preview of the first image of the record (with a count when there are more results), the operation kind, date, model, size, and prompt. Available actions:

- **Copy prompt** — copies the prompt to the clipboard.
- **Generate again** or **Run edit again** — reruns the record's prompt and settings. The saved seed is not carried over, so a new variation is created; the result is added to history and the gallery.
- **Edit this image** — expands an instruction field and creates a new edit record based on the first image of the record.

Gallery actions call the QwenCloud API directly through the Host, without the chat model. Every successful run is billed at QwenCloud prices. If a record has a DSH attachment reference, its preview uses the smaller variant generated by DSH; older records load the original file. All previews are fetched through the authenticated local route `/imaging-rpc/image`; files are not publicly served.

### Settings in Plugins

Open the `dsh-imaging-plugin` page under **Plugins**. Saving settings uses the DSH configuration editor; after saving, the plugin reloads, so an active request may be interrupted.

The **API key** field is separate and write-only. **Save key** stores the value through DSH `credentials.set` under the configured reference, and **Clear stored key** removes the stored value through `credentials.unset`; neither action reloads the plugin. The full key is never displayed — the form shows availability and, when DSH provides one, a masked preview. Saving replaces the credential used by every feature that shares the reference; clearing affects those features too and may reveal an environment fallback. If you change the credential reference, save the settings first and then enter the key for the new reference.

## Storage, privacy, and cost

- Prompts, request parameters, the key in the `Authorization` header, and local input images sent as `data:` URLs go only to the configured QwenCloud endpoint. Changing `baseURL` sends the data to a different address.
- The API key is stored by the DSH credential store under the reference in `apiKeyEnv`. The settings form sends it only over the authenticated local Host route and never writes it to plugin configuration or history. Clearing removes the stored value under that reference and may make an environment fallback active again.
- If you supply a public URL in `images`, QwenCloud downloads that resource itself. Use only addresses that may be disclosed to the service; do not provide private addresses requiring authorization.
- Original output image bytes are saved under `outputDir` with a unique filename; files are not deleted automatically.
- If the local file write fails, the image may still return as an inline preview with a warning about the missing local copy. When creating an attachment also fails, the tool returns an error with the reason.
- DSH also stores a normalized copy as an attachment under `$DSH_HOME/attachments`. Normalization may change the format or dimensions of the copy displayed in chat.
- The history manifest contains prompts, parameters, local paths or URLs of edit sources, result paths, usage metrics, and warnings. It contains no API key or base64 data. The file may contain private descriptions and paths — delete its lines to remove them; this does not delete image files.
- The plugin sends no telemetry and contacts no service other than the configured QwenCloud API, plus downloading a temporary result image URL if the service returns `url` instead of `base64`.
- Every successful `imaging_generate` or `imaging_edit` request — including one started from the gallery — is billed by QwenCloud according to the selected model and region. `imaging_status`, `imaging_models`, `imaging_history`, and merely loading the gallery make no paid requests.
- After HTTP 429 the plugin may retry up to `rateLimitRetries` times, obeying `Retry-After` and limiting the wait to 30 seconds. HTTP 5xx responses and timeouts are not retried automatically because the request may already have been accepted and billed.

## Limitations of version 0.3.2

- Synchronous requests only; QwenCloud's asynchronous mode is not implemented.
- The gallery shows the latest 20 records and only the first image of each record (with a count of the others). There is no fullscreen preview, comparison, or choice of another image from a record for editing.
- Records created before 0.3.0 have no DSH attachment reference, so their preview loads the original file rather than the smaller variant.
- There is no history cleanup tool in the UI; edit `manifest.jsonl` to remove records. Removing a record does not delete image files.
- The API key field is write-only; the full stored key is never displayed. Saving or clearing it applies to every feature that uses the same DSH credential reference.
- No automatic retries for HTTP 5xx errors or timeouts; only HTTP 429 is retried.
- Editing is prompt-based; there are no masks, local inpainting, or a dedicated face-preservation mode.
- History covers only calls made since version 0.2.0 (the first version with a manifest); earlier images are not imported automatically.
- Edit input is limited to 1–3 images of up to 10 MiB each. Public URLs must be reachable by QwenCloud.
- `imaging_status` checks credential presence only; it makes no paid request and performs no connection test.
- `promptExtendMode` and `enableThinking` apply to `imaging_generate` only.
- Technical error messages returned by the Host or the QwenCloud API are displayed in English; UI labels and form validation messages are translated.
- Only `qwen-image-3.0` and `qwen-image-3.0-pro` are supported.

## Troubleshooting

| Symptom | Check |
|---|---|
| `keyReady: false` | Whether DSH stores a key under `QWENCLOUD_IMAGE_API_KEY`; if the provider uses another reference, set it in `apiKeyEnv`. |
| HTTP 400, 403, or 404 / no model access | Frankfurt region, **Global** deployment scope, correct model name, and a key created in that region. |
| HTTP 401 / invalid or expired key | `imaging_status` may still show `keyReady: true` because it only checks credential presence. Update the key referenced by `apiKeyEnv` (normally `QWENCLOUD_IMAGE_API_KEY`) in DSH and retry. |
| `Local reference image is outside the allowed image directories` | Move the image into the session directory, `outputDir`, `$DSH_HOME/imaging`, or `$DSH_HOME/attachments`. Do not use a symlink pointing outside those directories. |
| `Reference image exceeds the 10 MiB limit` or a format error | Reduce the file to 10 MiB and use JPEG, PNG, WEBP, GIF, BMP, or TIFF. |
| `model must be one of...`, `n must be...`, or a `size` error | The allowed parameter values and area/aspect limits described above. |
| The image is in chat but there is no local file | Write permissions, free disk space, and the `outputDir` path; the result contains a warning with the reason. |
| The file is on disk but there is no inline preview in chat | Whether the attachment service is available (`inlinePreview` in `imaging_status`) and whether the result contains an attachment warning. |
| HTTP 429 persists after retries | Reduce concurrent calls or raise `rateLimitRetries`; the plugin obeys `Retry-After` for up to 30 seconds. |
| HTTP 5xx or request timeout | Increase `timeoutMs` or retry manually. The plugin does not retry those requests automatically. |
| Empty history after an upgrade | `imaging_history` shows only operations stored since 0.2.0; also check access to the history file in `imaging_status`. |
| The **Imaging** panel or the settings section is missing | Check that the 0.3.2 package is enabled in the same profile and refresh the DSH page after updating. |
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

Tests use a local HTTP server and never call the paid QwenCloud API. They cover generation, editing, allowed image sources, the history manifest, HTTP 429 retries, 5xx responses, partial save failures, gallery actions, the RPC route, client bundle loading, and dictionary completeness.

Structure:

- `index.js` — Host entry: five tools, validation, reference images, API calls, file and attachment storage, history manifest, gallery action service, and the protected RPC route.
- `client.js` — prebuilt client bundle: **Imaging** gallery, settings form, and panel icon; uses React provided by DSH.
- `cordis.patch.yml` — default plugin row and configuration.
- `test/smoke.mjs` — unit and integration tests with a local HTTP server.
- `test/client.mjs` — client bundle loading, slot registration, and translation completeness tests.
- `locale/en.json`, `locale/zh.json` — plugin UI metadata.
- `icon.svg` — plugin icon.

## Chinese documentation

A full Chinese README is available in [README.zh.md](README.zh.md).

## License

MIT. See [LICENSE](LICENSE).
