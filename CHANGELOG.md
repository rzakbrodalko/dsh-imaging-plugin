# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [1.1.2] - 2027-01-02

### Fixed

- **Gallery previews no longer crop the image.** Card main previews, multi-image thumbnail strips, and the **Source image** chooser now use full-frame fitting (`object-fit: contain`) inside their square frames. The original aspect ratio and composition stay visible; only neutral letterboxing is added when needed.

### Changed

- README and README.zh describe the full-frame gallery previews and square-tile layout.
- Refreshed the README gallery screenshot to the current 1.1.2 view with full-frame previews and prompt search; updated its alt text and caption.

## [1.1.1] - 2026-12-27

### Fixed

- **DSH 0.4 compatibility**: widened `engines.dsh` from `^0.3.0-rc.5` to `^0.3.0-rc.5 || ^0.4.0-rc.1`, so DSH 0.4.0-rc.1 no longer rejects the bundle as incompatible. The plugin's DSH API usage was checked against the 0.4.0 upgrade guides; no used surface changed.

### Changed

- README and README.zh list the compatible DSH range and identify 0.4.0-rc.1 as the compatibility verification version.

## [1.1.0] - 2026-12-26

### Added

- **Compare variants** in the image viewer: a responsive side-by-side grid of every available image in a multi-image record, with numbered labels. Click a tile to open that variant in single-image view; Escape leaves compare mode before closing the viewer.
- **Edit this image** from the viewer for the displayed image and from each compare tile, opening the record's edit form with that variant preselected.
- **Source image** selector in the edit form for multi-image records, with thumbnail choices for every available variant.

### Changed

- **Edit this image** no longer always edits the first image of a record. The selected variant's actual image index is sent to `history/edit`; the backend already validated the variant path.
- **Copy prompt** now uses the same transient **✓ Copied** button feedback and screen-reader announcement as **Copy image**, instead of a separate success banner; copy failures remain visible alerts.
- README and README.zh document the variant workflow; the corresponding limitation about editing only the first image has been removed.
- Added regression coverage that edits the second image of a two-image record and verifies the provider request carries that image.

## [1.0.0] - 2026-12-25

First stable release. It includes all functionality from `1.0.0-rc.1` through `1.0.0-rc.3` with no functional changes from `1.0.0-rc.3`.

### Added

- **Stable 1.0 compatibility contract**: the `imaging_*` tool names and core parameters, configuration field names and defaults, provider ids, and manifest reading are intended to remain backward compatible for the 1.0 line; breaking changes require a new major version. Internal RPC endpoints and UI presentation are not part of that promise.
- Complete 1.0 feature set: pluggable QwenCloud and OpenAI Images providers, generation and editing, local history, gallery pagination and cleanup, prompt search and filters, multi-image viewer, and copy/reveal/download image actions.

### Changed

- Version promoted from `1.0.0-rc.3` to the stable `1.0.0` release; README installation instructions now use the stable package channel.
- README and Chinese README now open with optimized gallery and viewer screenshots (stored in `docs/screenshots/`), so the plugin's workflow is visible before installation.

## [1.0.0-rc.3] - 2026-12-25

### Added

- **Subtle category color cues** in the gallery: Generated records use a warm amber wash and Edited records use a cool teal wash, applied to the card surface, the kind badge, a thin divider above metadata, and the Reference images chip. The artwork itself is never tinted.
- **Colored type filter**: the Type filter is now a segmented control with generated/edited color dots and selected-state tinted backgrounds, replacing the neutral select while keeping the same filter behavior.
- **Reference images chip** for edit records, using the edit category tint.

### Changed

- Category accents are defined as shared CSS variables and mixed with DSH theme surface tokens so they adapt to light and dark themes; primary text remains the main contrast signal and the text labels remain the primary category indicator.
- Viewer success feedback is now a transient button label (`✓ Copied` or `Download started`, about 1.8 seconds) with a screen-reader live region, instead of a persistent green status line. Copy, show-in-folder, and download errors appear as a compact inline alert below the toolbar.
- README and Chinese README document the color system.

### Fixed

- The Type filter no longer uses a plain native select whose options could not carry category color cues.
- Multi-image cards now keep bottom breathing room below the thumbnail strip before the category divider, matching the spacing of single-image cards.

## [1.0.0-rc.2] - 2026-12-24

### Added

- **Copy image** in the image viewer: copies the original image to the system clipboard (converting to PNG when needed) so it can be pasted directly into WhatsApp, Messenger, Teams, or another app.
- **Show in folder** in the image viewer: opens the system file manager with the saved original image selected on Windows and macOS, or its containing folder on Linux. Uses a host-side command limited to a manifest record's saved image path.
- **Download original** in the image viewer: saves the original image through the browser download flow.
- **`history/reveal` RPC endpoint** and platform reveal-command helper for the file-manager action.

### Changed

- README and Chinese README document the new viewer actions, clipboard limitations, download location control, and remote/headless-host caveat for showing a file in a folder.

### Fixed

- The gallery no longer leaves users to find saved images by filename in `$DSH_HOME/imaging` when they want to send or inspect a result; the viewer now provides direct copy, reveal, and download actions.

## [1.0.0-rc.1] - 2026-12-24

First release candidate for the stable 1.0 line. The `imaging_*` tool names and core parameters, configuration field names and defaults, provider ids, and manifest reading are intended to remain backward compatible; breaking changes require a new major version. Internal RPC endpoints and UI presentation are not part of that compatibility promise.

### Added

- **Prompt search in the gallery and `imaging_history`**: the optional `query` matches prompt text while ignoring case and Latin diacritics (so `swieta` matches `święta`). Every whitespace-separated term must occur in the prompt; queries are limited to 200 characters and run locally without calling an image provider.
- **Type and provider filters**: filter history to `generate` or `edit` records and to a specific provider. The gallery shows a provider filter when the history contains more than one provider; `imaging_history` accepts `kind` and `provider`.
- **Gallery search toolbar**: a search field with a short debounce, **Clear search**, a **Type** selector, and a conditional **Provider** selector. Matching results keep pagination, hidden-record handling, and explicit cleanup actions; the footer reports matching record counts.
- **Clear filter state**: distinct empty states for no matching images and for records that are all hidden, with a **Clear filters** action where applicable.
- **Provider facet**: history responses include the providers present in the manifest so the gallery can offer a provider filter.
- **Compatibility contract**: the README now states which public surfaces are intended to remain stable for the 1.0 line.

### Changed

- `readHistory`, `history/list`, and `imaging_history` accept `query`, `kind`, and `provider`; responses include the applied filters, `providers`, and `manifestTotal`.
- `total` now counts records matching the active query and filters (and the hidden-record selection); `hiddenCount` likewise counts only matching hidden records. Storage still reports local images referenced by the whole manifest.
- Search and filters apply before the hidden-record rule, and **Show hidden** remains available even when the filtered or visible list is empty.
- The `imaging_history` description and README document prompt-search semantics and filter values.

### Fixed

- **Show hidden** is no longer hidden when filtering leaves no visible records, including the case where every record is hidden. The footer continues to render the hidden-records toggle in those states.

## [0.5.0] - 2026-12-24

### Added

- **Gallery pagination**: the gallery still starts with the latest 20 records, but **Load more** fetches older pages on demand. `history/list` and `imaging_history` accept `offset`; responses include `offset`, `limit`, and `hasMore`.
- **Local image storage counter**: the gallery header shows total size and file count of local images referenced by the manifest, including hidden records. DSH preview copies are managed separately and are not included.
- **Explicit per-record deletion**: each card has a **Delete** action with two clear choices:
  - **Hide record, keep files** removes the record from the gallery and default history view while preserving local files; hidden records can be shown with **Show hidden** and restored to the gallery.
  - **Delete record and files** permanently removes the manifest record and the local image files owned by it inside the configured `outputDir` or `$DSH_HOME/imaging`. DSH preview copies remain and files outside those directories are skipped and reported.
- **Hidden-record management**: **Show hidden (N)** toggle, **Restore to gallery** action, and `history/unhide`; `history/list` and `imaging_history` accept `includeHidden`.
- **Regression coverage** for offset pagination, storage accounting, hide/restore, permanent deletion, and RPC deletion endpoints.

### Changed

- `readHistory` and `imaging_history` now return pagination and storage metadata; hidden records are excluded from the default listing and count.
- Deleting local files is limited to the configured `outputDir` and `$DSH_HOME/imaging`; failed or out-of-scope deletions are reported instead of being silently ignored.
- The gallery footer reports visible records and offers loading older pages and a hidden-records toggle.

## [0.4.1] - 2026-12-24

### Added

- **Multi-image gallery thumbnails**: a record with several results now shows every available image in a thumbnail strip instead of only the first one.
- **In-app image viewer**: click a main preview or any thumbnail to open the original image in a dialog with previous/next controls, Left/Right arrow-key navigation, and Escape, close-button, or backdrop dismissal. The viewer uses the authenticated local image route, so no protected URL has to be opened in a separate browser tab.

### Fixed

- Gallery previews no longer use a relative `target="_blank"` link that could not open the protected image; full images open inside the DSH window.
- Multi-image cards resolve every available image by its original manifest index, so a missing earlier file does not hide the remaining images.

## [0.4.0] - 2026-12-23

First npm-published release.

### Added

- **Provider registry** with first-class adapters for QwenCloud (`qwencloud`, the default) and OpenAI Images (`openai`).
- **OpenAI Images provider**: JSON generation through `/images/generations`, multipart editing through `/images/edits`, custom base URLs and model ids, and the default `OPENAI_API_KEY` credential reference.
- **Provider-aware tools**: image tools expose only the parameters supported by the active provider; QwenCloud-only controls are omitted from the OpenAI schema and rejected if passed directly.
- **Provider selection in settings**: choose the provider from a list; the model field adapts to a QwenCloud select or an OpenAI free-form input with suggestions; changing the provider resets the base URL, model, and credential reference to that provider's defaults.
- **Provider-aware history and gallery**: records store the provider id and display name. Cards show the provider and visibly disable rerun and edit actions when the record was created by another provider.
- **Provider capabilities in status and model discovery**: `imaging_status` reports the provider, display name, generate/edit endpoints, capabilities, allowed reference media types, and model suggestions; `imaging_models` reports the same capabilities plus model options.
- **Provider-specific reference validation**: QwenCloud accepts JPEG, PNG, WEBP, GIF, BMP, and TIFF references or public URLs; OpenAI Images accepts local PNG, JPEG, and WEBP files and rejects remote URLs for editing.
- **Release infrastructure**: npm package metadata, English and Chinese npm installation instructions, `CHANGELOG.md`, `PUBLISHING.md`, a CI workflow, and the `v0.4.0` GitHub release.
- **Documentation** in English and Chinese for provider configuration, OpenAI Images, provider-specific limits, and upgrade notes.

### Changed

- `imaging_status` now reports `modelSuggestions` instead of `supportedModels` and sets `region` only for QwenCloud; non-QwenCloud providers report `null`.
- OpenAI Images uses a broad plugin-side size check and does not enforce a model-specific closed list; the tool description and README state that the provider or model may accept only a narrower set.
- The npm tarball no longer includes the test suite; checks still run before packaging through `prepack`.
- The default provider remains QwenCloud with `QWENCLOUD_IMAGE_API_KEY`.

### Fixed

- Gallery cards no longer offer actions that only fail on click when their provider differs from the active one; they show the provider and a visible explanation instead.
- OpenAI edit validation rejects reference formats that the OpenAI Images API does not accept before uploading a request.
- The API key placeholder and credential-reference validation no longer assume QwenCloud in the settings form.
- The gallery header shows the provider and model instead of a `custom` region for non-QwenCloud providers.

## [0.3.2] - 2026-12-23

### Changed

- The default QwenCloud credential reference is now `QWENCLOUD_IMAGE_API_KEY`, dedicated to this plugin, instead of the shared `QWENCLOUD_API_KEY`. Existing credentials under the old reference are left untouched; after upgrading, save a key under the dedicated reference or explicitly set `apiKeyEnv` to keep sharing.
- Updated English and Chinese README migration guidance and settings examples.

## [0.3.1] - 2026-12-23

### Added

- **API key management in the settings form**: a write-only API key field, **Save key**, **Clear stored key** with inline confirmation, DSH masked key preview when available, and a guard that requires saving settings after changing the credential reference.

### Changed

- Project documentation and interface languages are English and Chinese; the Polish catalog was removed and the documentation switched to English and Chinese.

## [0.3.0] - 2026-12-23

### Added

- **Sidebar gallery** displaying the latest 20 history records with image previews, prompts, metadata, copy-prompt, rerun, and edit-first-image actions.
- **Settings form** on the plugin page for endpoint, default model, credential reference, output directory, timeout, and HTTP 429 retries, saved through the DSH configuration editor.
- Prebuilt client bundle with sidebar and plugin-configuration slots, plus authenticated local RPC routes for settings, gallery actions, and image previews.
- Tests for the client bundle, slot registration, and translation completeness.

## [0.2.0] - 2026-12-23

### Added

- **Image editing** with `imaging_edit`: 1–3 local or public reference images, instruction prompts, and editing requests to the QwenCloud Images API.
- **Local history** with `imaging_history` and the `$DSH_HOME/imaging/manifest.jsonl` manifest.
- **Prompt extension controls** `promptExtendMode` and `enableThinking` for generation.

## [0.1.0] - 2026-12-23

### Added

- Initial release: `imaging_generate`, `imaging_status`, and `imaging_models`.
- QwenCloud Qwen Image models `qwen-image-3.0` and `qwen-image-3.0-pro`.
- Local image storage under `$DSH_HOME/imaging`, DSH attachment previews, and DSH credential resolution.
- Generation controls for model, size, image count, negative prompt, prompt extension, seed, watermark, and filename prefix.
- HTTP 429 retries, partial-failure handling, English/Chinese documentation, and local-server tests.
