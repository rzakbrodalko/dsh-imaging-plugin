window.__ModuleLoader__.load({
  id: 'dsh-imaging-plugin',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useState } = React

    const NS = 'dsh-imaging'
    const MODELS = ['qwen-image-3.0', 'qwen-image-3.0-pro']
    const DEFAULT_PROVIDER = 'qwencloud'
    const DEFAULT_KEY_REF = 'QWENCLOUD_IMAGE_API_KEY'
    const GALLERY_PAGE_SIZE = 20

    const EN = {
      'Imaging': 'Imaging',
      'Image studio': 'Image studio',
      'Refresh': 'Refresh',
      'Loading…': 'Loading…',
      'Refresh failed: {error}': 'Refresh failed: {error}',
      'Refresh failed.': 'Refresh failed.',
      '{model} · {region}': '{model} · {region}',
      'No API key found under {ref}. Configure it in DSH credentials, or change the reference in the plugin settings.': 'No API key found under {ref}. Configure it in DSH credentials, or change the reference in the plugin settings.',
      'Generated': 'Generated',
      'Edited': 'Edited',
      'Copy prompt': 'Copy prompt',
      'Prompt copied.': 'Prompt copied.',
      'Could not copy prompt: {error}': 'Could not copy prompt: {error}',
      'Generate again': 'Generate again',
      'Run edit again': 'Run edit again',
      'Running…': 'Running…',
      'Edit this image': 'Edit this image',
      'Cancel': 'Cancel',
      'Describe how to change this image…': 'Describe how to change this image…',
      'Generate edit': 'Generate edit',
      'Generating edit…': 'Generating edit…',
      'Enter an editing instruction.': 'Enter an editing instruction.',
      'Image generated again.': 'Image generated again.',
      'Edit ran again.': 'Edit ran again.',
      'Edit created.': 'Edit created.',
      'Uses {model} at {size}.': 'Uses {model} at {size}.',
      'No local preview': 'No local preview',
      'Image no longer exists on disk.': 'Image no longer exists on disk.',
      'Reference images: {count}': 'Reference images: {count}',
      'Reference image files are missing; this edit cannot be rerun.': 'Reference image files are missing; this edit cannot be rerun.',
      'Showing latest {shown} of {total} records.': 'Showing latest {shown} of {total} records.',
      '{count} history records': '{count} history records',
      'No images yet': 'No images yet',
      'Use imaging_generate or imaging_edit in a chat, or run a prompt from this gallery. Generated and edited images will appear here.': 'Use imaging_generate or imaging_edit in a chat, or run a prompt from this gallery. Generated and edited images will appear here.',
      'Imaging settings': 'Imaging settings',
      'Configure the image provider, endpoint, default model, and retry policy. Saving settings reloads the plugin; the API key is saved separately in DSH credentials.': 'Configure the image provider, endpoint, default model, and retry policy. Saving settings reloads the plugin; the API key is saved separately in DSH credentials.',
      'Base URL': 'Base URL',
      'Default model': 'Default model',
      'Credential reference': 'Credential reference',
      'Output directory': 'Output directory',
      'Request timeout (ms)': 'Request timeout (ms)',
      '429 retry limit': '429 retry limit',
      'Base URL is required.': 'Base URL is required.',
      'Credential reference must be a valid variable name (letters, digits and underscores).': 'Credential reference must be a valid variable name (letters, digits and underscores).',
      'Timeout must be an integer from 1000 to 3600000.': 'Timeout must be an integer from 1000 to 3600000.',
      '429 retry limit must be an integer from 0 to 5.': '429 retry limit must be an integer from 0 to 5.',
      'Output directory must be an absolute path.': 'Output directory must be an absolute path.',
      'Save settings': 'Save settings',
      'Saving…': 'Saving…',
      'Reload': 'Reload',
      'Settings saved. The plugin was reloaded.': 'Settings saved. The plugin was reloaded.',
      'Settings were sent, but reload confirmation failed. Reload the page or check the plugin configuration.': 'Settings were sent, but reload confirmation failed. Reload the page or check the plugin configuration.',
      'Could not save settings: {error}': 'Could not save settings: {error}',
      'Could not load settings: {error}': 'Could not load settings: {error}',
      'Credential available under {ref}.': 'Credential available under {ref}.',
      'Credential missing under {ref}. Add it in DSH credentials before generating images.': 'Credential missing under {ref}. Add it in DSH credentials before generating images.',
      'Credentials are managed by DSH and are never stored or displayed here.': 'Credentials are managed by DSH and are never stored or displayed here.',
      'History file: {path}': 'History file: {path}',
      'Configuration cannot be saved in this profile because the configuration editor is unavailable.': 'Configuration cannot be saved in this profile because the configuration editor is unavailable.',
      'Configure the image provider, model, endpoint, and retry policy.': 'Configure the image provider, model, endpoint, and retry policy.',
      'Open full image': 'Open full image',
      'Image viewer': 'Image viewer',
      'Close image viewer': 'Close image viewer',
      'Previous image': 'Previous image',
      'Next image': 'Next image',
      'Images in this record': 'Images in this record',
      'View image {index} of {count}': 'View image {index} of {count}',
      'Image {current} of {total}': 'Image {current} of {total}',
      '{count} variants': '{count} variants',
      'Compare variants': 'Compare variants',
      'Back to single view': 'Back to single view',
      'Source image': 'Source image',
      'Use image {index} as edit source': 'Use image {index} as edit source',
      'Copy image': 'Copy image',
      'Copying…': 'Copying…',
      'Copied': 'Copied',
      'Image copied to clipboard.': 'Image copied to clipboard.',
      'Could not copy image: {error}': 'Could not copy image: {error}',
      'Show in folder': 'Show in folder',
      'Opening folder…': 'Opening folder…',
      'Could not show in folder: {error}': 'Could not show in folder: {error}',
      'Download original': 'Download original',
      'Downloading…': 'Downloading…',
      'Download started': 'Download started',
      'Download started.': 'Download started.',
      'Could not download image: {error}': 'Could not download image: {error}',
      'Local image storage: {size} ({count} files)': 'Local image storage: {size} ({count} files)',
      'Search': 'Search',
      'Search prompts…': 'Search prompts…',
      'Clear search': 'Clear search',
      'Type': 'Type',
      'All types': 'All types',
      'All providers': 'All providers',
      'No matching images': 'No matching images',
      'Try a different search or clear the filters.': 'Try a different search or clear the filters.',
      'Clear filters': 'Clear filters',
      'No visible images': 'No visible images',
      'Hidden records are still available. Use Show hidden to see them.': 'Hidden records are still available. Use Show hidden to see them.',
      'Showing latest {shown} of {total} matching records.': 'Showing latest {shown} of {total} matching records.',
      '{count} matching records': '{count} matching records',
      '1 matching record': '1 matching record',
      '1 history record': '1 history record',
      'Load more': 'Load more',
      'Loading more…': 'Loading more…',
      'Could not load more history: {error}': 'Could not load more history: {error}',
      'Delete': 'Delete',
      'Hidden': 'Hidden',
      'Show hidden ({count})': 'Show hidden ({count})',
      'Show visible only': 'Show visible only',
      'Restore to gallery': 'Restore to gallery',
      'Restoring…': 'Restoring…',
      'Record restored to the gallery.': 'Record restored to the gallery.',
      'Could not restore record: {error}': 'Could not restore record: {error}',
      'Hiding a record keeps local image files. Deleting the record and files is permanent. DSH preview copies are managed separately.': 'Hiding a record keeps local image files. Deleting the record and files is permanent. DSH preview copies are managed separately.',
      'This record is hidden from the gallery. Deleting it and its local files is permanent. DSH preview copies are managed separately.': 'This record is hidden from the gallery. Deleting it and its local files is permanent. DSH preview copies are managed separately.',
      'Hide record, keep files': 'Hide record, keep files',
      'Delete record and files': 'Delete record and files',
      'Could not delete record: {error}': 'Could not delete record: {error}',
      'Record hidden from the gallery. Local image files were kept.': 'Record hidden from the gallery. Local image files were kept.',
      'Record and {count} local image file(s) removed, freeing {size}. DSH previews remain.': 'Record and {count} local image file(s) removed, freeing {size}. DSH previews remain.',
      'Record deleted, but {count} local image file(s) could not be removed. Remove them manually if needed.': 'Record deleted, but {count} local image file(s) could not be removed. Remove them manually if needed.',
      'Preview of {prompt}': 'Preview of {prompt}',
      'Request failed.': 'Request failed.',
      'Request failed ({status}).': 'Request failed ({status}).',
      'API key': 'API key',
      'Enter an API key.': 'Enter an API key.',
      'Saving key…': 'Saving key…',
      'Save key': 'Save key',
      'Clear stored key': 'Clear stored key',
      'Confirm clear': 'Confirm clear',
      'API key saved under {ref}.': 'API key saved under {ref}.',
      'Stored credential cleared under {ref}. If an environment fallback exists, it may still be used.': 'Stored credential cleared under {ref}. If an environment fallback exists, it may still be used.',
      'Could not save API key: {error}': 'Could not save API key: {error}',
      'Could not clear API key: {error}': 'Could not clear API key: {error}',
      'The API key is stored in the DSH credential store under {ref} and is never written to the plugin configuration or history. Saving replaces the credential used by every feature that shares this reference.': 'The API key is stored in the DSH credential store under {ref} and is never written to the plugin configuration or history. Saving replaces the credential used by every feature that shares this reference.',
      'Stored credential preview: {masked}': 'Stored credential preview: {masked}',
      'Credential storage is unavailable in this profile.': 'Credential storage is unavailable in this profile.',
      'Save settings first to apply the new credential reference before changing its key.': 'Save settings first to apply the new credential reference before changing its key.',
      'Clearing affects every feature that uses {ref}.': 'Clearing affects every feature that uses {ref}.',
      'Enter a new key to replace the stored one': 'Enter a new key to replace the stored one',
      'Enter the API key for this provider': 'Enter the API key for this provider',
      'Provider': 'Provider',
      'Model is required.': 'Model is required.',
      'Suggested models: {models}': 'Suggested models: {models}',
      '{provider} · {model}': '{provider} · {model}',
      'Created with {provider}. Switch to that provider in settings to rerun or edit this entry.': 'Created with {provider}. Switch to that provider in settings to rerun or edit this entry.',
    }

    const ZH = {
      'Imaging': '图像',
      'Image studio': '图像工作室',
      'Refresh': '刷新',
      'Loading…': '加载中…',
      'Refresh failed: {error}': '刷新失败：{error}',
      'Refresh failed.': '刷新失败。',
      '{model} · {region}': '{model} · {region}',
      'No API key found under {ref}. Configure it in DSH credentials, or change the reference in the plugin settings.': '未在 {ref} 下找到 API 密钥。请在 DSH 凭据中配置，或在插件设置中更改引用名称。',
      'Generated': '已生成',
      'Edited': '已编辑',
      'Copy prompt': '复制提示词',
      'Prompt copied.': '已复制提示词。',
      'Could not copy prompt: {error}': '无法复制提示词：{error}',
      'Generate again': '再次生成',
      'Run edit again': '再次运行编辑',
      'Running…': '运行中…',
      'Edit this image': '编辑此图像',
      'Cancel': '取消',
      'Describe how to change this image…': '描述如何修改这张图像…',
      'Generate edit': '生成编辑',
      'Generating edit…': '正在生成编辑…',
      'Enter an editing instruction.': '请输入编辑指令。',
      'Image generated again.': '已再次生成图像。',
      'Edit ran again.': '已再次运行编辑。',
      'Edit created.': '已创建编辑结果。',
      'Uses {model} at {size}.': '使用 {model}，尺寸 {size}。',
      'No local preview': '没有本地预览',
      'Image no longer exists on disk.': '图像文件已不在磁盘上。',
      'Reference images: {count}': '参考图像：{count}',
      'Reference image files are missing; this edit cannot be rerun.': '参考图像文件缺失，无法重新运行此编辑。',
      'Showing latest {shown} of {total} records.': '显示最近 {shown} 条，共 {total} 条记录。',
      '{count} history records': '历史记录数：{count}',
      'No images yet': '还没有图像',
      'Use imaging_generate or imaging_edit in a chat, or run a prompt from this gallery. Generated and edited images will appear here.': '在对话中使用 imaging_generate 或 imaging_edit，或从此画廊运行提示词。生成和编辑的图像会显示在这里。',
      'Imaging settings': '图像设置',
      'Configure the image provider, endpoint, default model, and retry policy. Saving settings reloads the plugin; the API key is saved separately in DSH credentials.': '配置图像提供商、端点、默认模型以及重试策略。保存设置会重新加载插件；API 密钥单独保存在 DSH 凭据中。',
      'Base URL': '基础 URL',
      'Default model': '默认模型',
      'Credential reference': '凭据引用',
      'Output directory': '输出目录',
      'Request timeout (ms)': '请求超时（毫秒）',
      '429 retry limit': 'HTTP 429 重试上限',
      'Base URL is required.': '必须填写基础 URL。',
      'Credential reference must be a valid variable name (letters, digits and underscores).': '凭据引用必须是有效的变量名（字母、数字和下划线）。',
      'Timeout must be an integer from 1000 to 3600000.': '超时必须是 1000 到 3600000 之间的整数。',
      '429 retry limit must be an integer from 0 to 5.': 'HTTP 429 重试上限必须是 0 到 5 之间的整数。',
      'Output directory must be an absolute path.': '输出目录必须是绝对路径。',
      'Save settings': '保存设置',
      'Saving…': '正在保存…',
      'Reload': '重新加载',
      'Settings saved. The plugin was reloaded.': '设置已保存，插件已重新加载。',
      'Settings were sent, but reload confirmation failed. Reload the page or check the plugin configuration.': '设置已发送，但无法确认插件重新加载。请刷新页面或检查插件配置。',
      'Could not save settings: {error}': '无法保存设置：{error}',
      'Could not load settings: {error}': '无法加载设置：{error}',
      'Credential available under {ref}.': '{ref} 下存在可用凭据。',
      'Credential missing under {ref}. Add it in DSH credentials before generating images.': '{ref} 下缺少凭据。生成图像前请在 DSH 凭据中添加。',
      'Credentials are managed by DSH and are never stored or displayed here.': '凭据由 DSH 管理，此处不会存储或显示。',
      'History file: {path}': '历史文件：{path}',
      'Configuration cannot be saved in this profile because the configuration editor is unavailable.': '此 profile 的配置编辑器不可用，无法保存配置。',
      'Configure the image provider, model, endpoint, and retry policy.': '配置图像提供商、模型、端点和重试策略。',
      'Open full image': '打开完整图像',
      'Image viewer': '图像查看器',
      'Close image viewer': '关闭图像查看器',
      'Previous image': '上一张',
      'Next image': '下一张',
      'Images in this record': '此记录中的图像',
      'View image {index} of {count}': '查看第 {index} 张图像（共 {count} 张）',
      'Image {current} of {total}': '第 {current} 张，共 {total} 张',
      '{count} variants': '{count} 个变体',
      'Compare variants': '比较变体',
      'Back to single view': '返回单图视图',
      'Source image': '源图像',
      'Use image {index} as edit source': '使用第 {index} 张图像作为编辑源',
      'Copy image': '复制图像',
      'Copying…': '正在复制…',
      'Copied': '已复制',
      'Image copied to clipboard.': '图像已复制到剪贴板。',
      'Could not copy image: {error}': '无法复制图像：{error}',
      'Show in folder': '在文件夹中显示',
      'Opening folder…': '正在打开文件夹…',
      'Could not show in folder: {error}': '无法在文件夹中显示：{error}',
      'Download original': '下载原始图像',
      'Downloading…': '正在下载…',
      'Download started': '已开始下载',
      'Download started.': '已开始下载。',
      'Could not download image: {error}': '无法下载图像：{error}',
      'Local image storage: {size} ({count} files)': '本地图像存储：{size}（{count} 个文件）',
      'Search': '搜索',
      'Search prompts…': '搜索提示词…',
      'Clear search': '清除搜索',
      'Type': '类型',
      'All types': '所有类型',
      'All providers': '所有提供商',
      'No matching images': '没有匹配的图像',
      'Try a different search or clear the filters.': '请尝试其他搜索词或清除筛选条件。',
      'Clear filters': '清除筛选',
      'No visible images': '没有可见图像',
      'Hidden records are still available. Use Show hidden to see them.': '隐藏记录仍然可用。使用“显示已隐藏”查看。',
      'Showing latest {shown} of {total} matching records.': '显示最新的 {shown} 条，共 {total} 条匹配记录。',
      '{count} matching records': '{count} 条匹配记录',
      '1 matching record': '1 条匹配记录',
      '1 history record': '1 条历史记录',
      'Load more': '加载更多',
      'Loading more…': '正在加载更多…',
      'Could not load more history: {error}': '无法加载更多历史记录：{error}',
      'Delete': '删除',
      'Hidden': '已隐藏',
      'Show hidden ({count})': '显示已隐藏（{count}）',
      'Show visible only': '仅显示可见记录',
      'Restore to gallery': '恢复到画廊',
      'Restoring…': '正在恢复…',
      'Record restored to the gallery.': '记录已恢复到画廊。',
      'Could not restore record: {error}': '无法恢复记录：{error}',
      'Hiding a record keeps local image files. Deleting the record and files is permanent. DSH preview copies are managed separately.': '隐藏记录会保留本地图像文件。删除记录和文件是永久操作。DSH 预览副本由 DSH 单独管理。',
      'This record is hidden from the gallery. Deleting it and its local files is permanent. DSH preview copies are managed separately.': '此记录已从画廊隐藏。删除记录及其本地文件是永久操作。DSH 预览副本由 DSH 单独管理。',
      'Hide record, keep files': '隐藏记录，保留文件',
      'Delete record and files': '删除记录和文件',
      'Could not delete record: {error}': '无法删除记录：{error}',
      'Record hidden from the gallery. Local image files were kept.': '记录已从画廊隐藏，本地图像文件已保留。',
      'Record and {count} local image file(s) removed, freeing {size}. DSH previews remain.': '已删除记录和 {count} 个本地图像文件，释放 {size}。DSH 预览仍保留。',
      'Record deleted, but {count} local image file(s) could not be removed. Remove them manually if needed.': '记录已删除，但无法删除 {count} 个本地图像文件。如有需要，请手动删除。',
      'Preview of {prompt}': '{prompt} 的预览',
      'Request failed.': '请求失败。',
      'Request failed ({status}).': '请求失败（{status}）。',
      'API key': 'API 密钥',
      'Enter an API key.': '请输入 API 密钥。',
      'Saving key…': '正在保存密钥…',
      'Save key': '保存密钥',
      'Clear stored key': '清除已保存的密钥',
      'Confirm clear': '确认清除',
      'API key saved under {ref}.': 'API 密钥已保存到 {ref}。',
      'Stored credential cleared under {ref}. If an environment fallback exists, it may still be used.': '已清除 {ref} 下保存的凭据。如果存在环境回退，仍可能继续使用。',
      'Could not save API key: {error}': '无法保存 API 密钥：{error}',
      'Could not clear API key: {error}': '无法清除 API 密钥：{error}',
      'The API key is stored in the DSH credential store under {ref} and is never written to the plugin configuration or history. Saving replaces the credential used by every feature that shares this reference.': 'API 密钥保存在 {ref} 下的 DSH 凭据存储中，绝不会写入插件配置或历史记录。保存会替换所有共享此引用的功能所使用的凭据。',
      'Stored credential preview: {masked}': '已保存凭据的预览：{masked}',
      'Credential storage is unavailable in this profile.': '此 profile 中无法使用凭据存储。',
      'Save settings first to apply the new credential reference before changing its key.': '请先保存设置以应用新的凭据引用，然后再更改其密钥。',
      'Clearing affects every feature that uses {ref}.': '清除会影响所有使用 {ref} 的功能。',
      'Enter a new key to replace the stored one': '输入新密钥以替换已保存的密钥',
      'Enter the API key for this provider': '输入此提供商的 API 密钥',
      'Provider': '提供商',
      'Model is required.': '必须填写模型。',
      'Suggested models: {models}': '建议模型：{models}',
      '{provider} · {model}': '{provider} · {model}',
      'Created with {provider}. Switch to that provider in settings to rerun or edit this entry.': '由此提供商创建：{provider}。请在设置中切换到该提供商，然后重新运行或编辑此记录。',
    }

    const CSS = `
.dsh-imaging-root{--dsh-imaging-create-accent:#b9783f;--dsh-imaging-edit-accent:#4c8795;flex:1;min-height:0;overflow:auto;padding:18px clamp(20px,4vw,44px) 40px;color:var(--dsw-alias-label-primary);box-sizing:border-box}
.dsh-imaging-wrap{max-width:1100px;margin:0 auto}
.dsh-imaging-head{display:flex;align-items:flex-start;gap:14px;margin-bottom:18px}
.dsh-imaging-head h1{margin:0;font-size:20px;font-weight:600;letter-spacing:-.01em}
.dsh-imaging-sub{margin:4px 0 0;color:var(--dsw-alias-label-secondary);font-size:12px}
.dsh-imaging-spacer{flex:1}
.dsh-imaging-btn{appearance:none;height:30px;padding:0 11px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;cursor:pointer;white-space:nowrap;transition:background-color .12s ease,border-color .12s ease,color .12s ease}
.dsh-imaging-btn:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l2))}
.dsh-imaging-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dsh-imaging-btn:disabled{opacity:.5;cursor:default}
.dsh-imaging-btn[aria-disabled="true"]{opacity:.5;cursor:default}
.dsh-imaging-btn[aria-disabled="true"]:hover{background:var(--dsw-alias-bg-layer-1);border-color:var(--dsw-alias-border-l2)}
.dsh-imaging-btn.is-primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}
.dsh-imaging-btn.is-primary:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-brand-primary) 78%,#000);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 78%,#000)}
.dsh-imaging-btn.is-danger{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 45%,var(--dsw-alias-border-l2))}
.dsh-imaging-btn.is-danger:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 9%,var(--dsw-alias-bg-layer-1));border-color:var(--dsw-alias-state-error-primary)}
.dsh-imaging-banner{border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);border-radius:10px;padding:10px 12px;margin:0 0 14px;font-size:13px;line-height:1.5}
.dsh-imaging-banner.is-error{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 45%,var(--dsw-alias-border-l1));color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 7%,var(--dsw-alias-bg-layer-1))}
.dsh-imaging-banner.is-success{border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,var(--dsw-alias-border-l1));color:var(--dsw-alias-state-success-primary)}
.dsh-imaging-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px}
.dsh-imaging-toolbar{display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px 12px;margin:0 0 14px}
.dsh-imaging-toolbar-field{display:flex;flex-direction:column;gap:4px;min-width:0}
.dsh-imaging-toolbar-field.is-search{flex:1 1 260px}
.dsh-imaging-toolbar-field.is-filter{flex:0 1 170px}
.dsh-imaging-toolbar-field.is-type{flex:0 1 auto}
.dsh-imaging-search-row{display:flex;align-items:center;gap:6px}
.dsh-imaging-search-row .dsh-imaging-input{flex:1;min-width:0}
.dsh-imaging-toolbar .dsh-imaging-btn{height:32px}
.dsh-imaging-type-filter{display:flex;flex-wrap:wrap;gap:4px}
.dsh-imaging-type-option{appearance:none;display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:1;cursor:pointer;white-space:nowrap;transition:background-color .12s ease,border-color .12s ease,color .12s ease}
.dsh-imaging-type-option:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,var(--dsw-alias-border-l1))}
.dsh-imaging-type-option:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dsh-imaging-type-option.is-generate{--dsh-imaging-accent:var(--dsh-imaging-create-accent)}
.dsh-imaging-type-option.is-edit{--dsh-imaging-accent:var(--dsh-imaging-edit-accent)}
.dsh-imaging-type-option.is-selected{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,var(--dsw-alias-border-l1))}
.dsh-imaging-type-option.is-selected.is-generate,.dsh-imaging-type-option.is-selected.is-edit{background:color-mix(in srgb,var(--dsh-imaging-accent) 14%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsh-imaging-accent) 42%,var(--dsw-alias-border-l1))}
.dsh-imaging-type-dot{width:7px;height:7px;border-radius:50%;background:var(--dsh-imaging-accent,var(--dsw-alias-label-secondary));flex:0 0 auto}
.dsh-imaging-empty-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.dsh-imaging-card{border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsh-imaging-wash,var(--dsw-alias-bg-layer-1));overflow:hidden;display:flex;flex-direction:column;min-width:0}
.dsh-imaging-card.is-generate{--dsh-imaging-accent:var(--dsh-imaging-create-accent);--dsh-imaging-wash:color-mix(in srgb,var(--dsh-imaging-accent) 5%,var(--dsw-alias-bg-layer-1))}
.dsh-imaging-card.is-edit{--dsh-imaging-accent:var(--dsh-imaging-edit-accent);--dsh-imaging-wash:color-mix(in srgb,var(--dsh-imaging-accent) 5%,var(--dsw-alias-bg-layer-1))}
.dsh-imaging-media{position:relative;aspect-ratio:1/1;background:var(--dsw-alias-bg-layer-2);display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-secondary);font-size:12px;overflow:hidden;text-align:center;padding:10px;box-sizing:border-box}
.dsh-imaging-open{appearance:none;display:block;width:100%;height:100%;margin:0;padding:0;border:0;border-radius:8px;background:transparent;color:inherit;cursor:zoom-in}
.dsh-imaging-open:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:3px}
.dsh-imaging-media img{display:block;width:100%;height:100%;object-fit:contain}
.dsh-imaging-count{position:absolute;right:8px;bottom:8px;background:color-mix(in srgb,var(--dsw-alias-bg-base) 85%,transparent);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l1);border-radius:999px;padding:2px 8px;font-size:11px}
.dsh-imaging-thumbs{display:grid;grid-template-columns:repeat(auto-fit,minmax(52px,1fr));gap:6px;padding:8px 10px 10px;background:var(--dsh-imaging-wash,var(--dsw-alias-bg-layer-1))}
.dsh-imaging-thumb{appearance:none;display:block;min-width:0;padding:0;border:1px solid var(--dsw-alias-border-l1);border-radius:7px;overflow:hidden;background:var(--dsw-alias-bg-layer-2);cursor:zoom-in;aspect-ratio:1/1}
.dsh-imaging-thumb:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,var(--dsw-alias-border-l1))}
.dsh-imaging-thumb:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dsh-imaging-thumb img{display:block;width:100%;height:100%;object-fit:contain}
.dsh-imaging-card-body{border-top:2px solid color-mix(in srgb,var(--dsh-imaging-accent,transparent) 46%,transparent);padding:12px 12px 14px;display:flex;flex-direction:column;gap:8px;flex:1;min-width:0}
.dsh-imaging-card-top{display:flex;align-items:center;gap:8px;font-size:11px;color:var(--dsw-alias-label-secondary)}
.dsh-imaging-kind{border:1px solid var(--dsw-alias-border-l2);border-radius:999px;padding:2px 8px;color:var(--dsw-alias-label-primary);font-size:11px}
.dsh-imaging-kind-category{border-color:color-mix(in srgb,var(--dsh-imaging-accent) 43%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsh-imaging-accent) 15%,var(--dsw-alias-bg-layer-1))}
.dsh-imaging-date{margin-left:auto;white-space:nowrap}
.dsh-imaging-prompt{margin:0;font-size:13px;line-height:1.5;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.dsh-imaging-meta{margin:0;font-size:11px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.dsh-imaging-reference{display:inline-block;align-self:flex-start;padding:2px 7px;border-radius:999px;background:color-mix(in srgb,var(--dsh-imaging-accent) 9%,transparent)}
.dsh-imaging-actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:auto;padding-top:4px}
.dsh-imaging-edit-form{display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--dsw-alias-border-l1);padding-top:10px}
.dsh-imaging-edit-source{display:flex;flex-direction:column;gap:5px;min-width:0}
.dsh-imaging-edit-source-options{display:flex;gap:6px;flex-wrap:wrap}
.dsh-imaging-edit-source-option{position:relative;appearance:none;width:58px;height:58px;padding:0;border:2px solid transparent;border-radius:8px;overflow:hidden;background:var(--dsw-alias-bg-layer-2);cursor:pointer;box-sizing:border-box}
.dsh-imaging-edit-source-option img{display:block;width:100%;height:100%;object-fit:contain}
.dsh-imaging-edit-source-option:hover:not(:disabled){border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent)}
.dsh-imaging-edit-source-option.is-selected{border-color:var(--dsw-alias-brand-primary)}
.dsh-imaging-edit-source-option:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dsh-imaging-edit-source-option:disabled{opacity:.5;cursor:default}
.dsh-imaging-edit-source-index{position:absolute;right:3px;bottom:3px;min-width:16px;height:16px;display:flex;align-items:center;justify-content:center;padding:0 4px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-bg-base) 86%,transparent);color:var(--dsw-alias-label-primary);font-size:10px;line-height:1;box-sizing:border-box}
.dsh-imaging-delete{display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--dsw-alias-border-l1);padding-top:10px}
.dsh-imaging-textarea{width:100%;min-height:76px;resize:vertical;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:1.45;padding:8px 10px;box-sizing:border-box}
.dsh-imaging-textarea:focus,.dsh-imaging-input:focus,.dsh-imaging-select:focus{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dsh-imaging-empty{border:1px dashed var(--dsw-alias-border-l2);border-radius:14px;padding:28px 22px;background:var(--dsw-alias-bg-layer-1);max-width:620px}
.dsh-imaging-empty h2{margin:0 0 8px;font-size:16px;font-weight:500}
.dsh-imaging-empty p{margin:0;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.55}
.dsh-imaging-foot{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:16px;color:var(--dsw-alias-label-secondary);font-size:12px}
.dsh-imaging-config{display:flex;flex-direction:column;gap:14px;font-size:13px;max-width:900px}
.dsh-imaging-config-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 16px}
@media (max-width:720px){.dsh-imaging-config-grid{grid-template-columns:1fr}.dsh-imaging-head{flex-wrap:wrap}}
.dsh-imaging-field{display:flex;flex-direction:column;gap:5px;min-width:0}
.dsh-imaging-field.is-wide{grid-column:1/-1}
.dsh-imaging-label{font-size:12px;color:var(--dsw-alias-label-secondary)}
.dsh-imaging-input,.dsh-imaging-select{height:32px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;padding:0 10px;box-sizing:border-box;width:100%}
.dsh-imaging-help{font-size:12px;color:var(--dsw-alias-label-secondary);line-height:1.45;overflow-wrap:anywhere}
.dsh-imaging-config-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.dsh-imaging-state{display:flex;gap:8px;align-items:baseline;font-size:13px}
.dsh-imaging-dot{width:8px;height:8px;border-radius:50%;background:var(--dsw-alias-state-success-primary);display:inline-block;flex:0 0 auto}
.dsh-imaging-dot.is-missing{background:var(--dsw-alias-state-error-primary)}
.dsh-imaging-inset{border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);padding:12px;display:flex;flex-direction:column;gap:8px}
.dsh-imaging-viewer-backdrop{position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;background:rgba(0,0,0,.72)}
.dsh-imaging-viewer{display:flex;flex-direction:column;gap:10px;width:min(94vw,1100px);max-height:92vh;padding:12px;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);box-shadow:0 24px 70px rgba(0,0,0,.35)}
.dsh-imaging-viewer-top{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.dsh-imaging-viewer-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-left:auto}
.dsh-imaging-viewer-count{font-size:12px;color:var(--dsw-alias-label-secondary)}
.dsh-imaging-viewer-close{appearance:none;width:30px;height:30px;padding:0;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:20px;line-height:1;cursor:pointer}
.dsh-imaging-viewer-close:hover,.dsh-imaging-viewer-nav:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,var(--dsw-alias-border-l2))}
.dsh-imaging-viewer-close:focus-visible,.dsh-imaging-viewer-nav:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dsh-imaging-viewer-error{margin:0;padding:7px 10px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 28%,var(--dsw-alias-border-l1));border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 6%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:1.45;overflow-wrap:anywhere}
.dsh-imaging-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.dsh-imaging-viewer-actions .dsh-imaging-btn{min-width:110px;display:inline-flex;align-items:center;justify-content:center}
.dsh-imaging-button-check{margin-right:5px}
.dsh-imaging-viewer-stage{position:relative;display:flex;align-items:center;justify-content:center;flex:1;min-height:0;overflow:hidden;border-radius:10px;background:var(--dsw-alias-bg-layer-2)}
.dsh-imaging-viewer-img{display:block;width:auto;height:auto;max-width:100%;max-height:calc(92vh - 150px);object-fit:contain}
.dsh-imaging-viewer-nav{position:absolute;top:50%;transform:translateY(-50%);appearance:none;width:36px;height:52px;padding:0;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:color-mix(in srgb,var(--dsw-alias-bg-base) 82%,transparent);color:var(--dsw-alias-label-primary);font:inherit;font-size:26px;line-height:1;cursor:pointer}
.dsh-imaging-viewer-nav.is-prev{left:10px}
.dsh-imaging-viewer-nav.is-next{right:10px}
.dsh-imaging-viewer-stage.is-compare{align-items:flex-start;justify-content:flex-start;overflow:auto;padding:12px;box-sizing:border-box}
.dsh-imaging-compare-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;width:100%}
.dsh-imaging-compare-item{display:flex;flex-direction:column;gap:8px;min-width:0}
.dsh-imaging-compare-open{appearance:none;display:flex;align-items:center;justify-content:center;min-height:220px;width:100%;padding:8px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);cursor:zoom-in;box-sizing:border-box}
.dsh-imaging-compare-open:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,var(--dsw-alias-border-l2))}
.dsh-imaging-compare-open:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dsh-imaging-compare-open img{display:block;width:auto;height:auto;max-width:100%;max-height:min(58vh,620px);object-fit:contain;border-radius:6px}
.dsh-imaging-compare-meta{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.dsh-imaging-compare-meta .dsh-imaging-btn{min-width:0}
.dsh-imaging-viewer-prompt{margin:0;max-height:4.5em;overflow:auto;font-size:12px;line-height:1.45;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
`

    function sleep(ms) {
      return new Promise(resolve => setTimeout(resolve, ms))
    }

    function errorText(error) {
      return error instanceof Error ? error.message : String(error)
    }

    function formatDate(value) {
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return String(value ?? '')
      try {
        return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
      } catch {
        return date.toLocaleString()
      }
    }

    function formatBytes(bytes) {
      let value = Number(bytes)
      if (!Number.isFinite(value) || value < 0) value = 0
      const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB']
      let unit = 0
      while (value >= 1024 && unit < units.length - 1) {
        value /= 1024
        unit += 1
      }
      return unit === 0 ? `${Math.round(value)} B` : `${value.toFixed(1)} ${units[unit]}`
    }

    async function copyText(text) {
      if (!globalThis.navigator || !globalThis.navigator.clipboard || typeof globalThis.navigator.clipboard.writeText !== 'function') {
        throw new Error('Clipboard is unavailable')
      }
      await globalThis.navigator.clipboard.writeText(text)
    }

    async function fetchImageBlob(url) {
      const response = await fetch(url)
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const blob = await response.blob()
      if (!blob || blob.size === 0) throw new Error('the image response is empty')
      return blob
    }

    async function toPngClipboardBlob(blob) {
      if (blob.type === 'image/png') return blob
      if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') {
        throw new Error('image conversion is unavailable')
      }
      const bitmap = await createImageBitmap(blob)
      try {
        const canvas = document.createElement('canvas')
        canvas.width = bitmap.width
        canvas.height = bitmap.height
        const context = canvas.getContext('2d')
        if (!context) throw new Error('image conversion is unavailable')
        context.drawImage(bitmap, 0, 0)
        return await new Promise((resolve, reject) => {
          canvas.toBlob(result => result ? resolve(result) : reject(new Error('could not encode the image as PNG')), 'image/png')
        })
      } finally {
        if (typeof bitmap.close === 'function') bitmap.close()
      }
    }

    async function copyImageFromUrl(url) {
      if (!globalThis.navigator?.clipboard || typeof globalThis.navigator.clipboard.write !== 'function'
        || typeof globalThis.ClipboardItem !== 'function') {
        throw new Error('image clipboard is unavailable; use Download original or Show in folder instead')
      }
      const source = await fetchImageBlob(url)
      const png = await toPngClipboardBlob(source)
      await globalThis.navigator.clipboard.write([new globalThis.ClipboardItem({ 'image/png': png })])
    }

    async function downloadImageFromUrl(url, fileName) {
      const blob = await fetchImageBlob(url)
      const objectUrl = URL.createObjectURL(blob)
      try {
        const link = document.createElement('a')
        link.href = objectUrl
        link.download = String(fileName || 'image').split(/[\\/]/).pop() || 'image'
        link.style.display = 'none'
        document.body.appendChild(link)
        link.click()
        link.remove()
      } finally {
        setTimeout(() => URL.revokeObjectURL(objectUrl), 5000)
      }
    }

    function imageUrl(entryId, index, preview = false) {
      return `imaging-rpc/image?id=${encodeURIComponent(entryId)}&index=${index}${preview ? '&preview=1' : ''}`
    }

    function ErrorBanner({ text, onRetry, retryLabel }) {
      return h('div', { className: 'dsh-imaging-banner is-error', role: 'alert' },
        h('span', null, text),
        onRetry ? h('button', { type: 'button', className: 'dsh-imaging-btn', style: { marginLeft: '10px' }, onClick: onRetry }, retryLabel) : null,
      )
    }

    function HistoryCard({ entry, t, busy, copiedPromptId, editingId, editImageIndex, editPrompt, setEditPrompt, onCopy, onRerun, onStartEdit, onCancelEdit, onSelectEditImage, onEdit, currentProvider, onView, deletingId, onAskDelete, onCancelDelete, onDelete, onRestore }) {
      const images = Array.isArray(entry.images) ? entry.images : []
      const availableImages = images
        .map((image, index) => ({ image, index }))
        .filter(item => item.image && item.image.exists && typeof item.image.path === 'string')
      const firstImage = availableImages[0]?.image
      const firstIndex = availableImages[0]?.index ?? 0
      const selectedEditIndex = availableImages.some(item => item.index === editImageIndex) ? editImageIndex : firstIndex
      const hasPreview = Boolean(firstImage)
      const allMissing = images.length > 0 && images.every(image => image && image.exists === false)
      const editing = editingId === entry.id
      const deleting = deletingId === entry.id
      const isHidden = entry.hidden === true
      const rerunBusy = busy === `rerun:${entry.id}`
      const editBusy = busy === `edit:${entry.id}`
      const restoreBusy = busy === `restore:${entry.id}`
      const missingSources = entry.kind === 'edit' && entry.sourceImagesExist === false
      const entryProvider = typeof entry.provider === 'string' && entry.provider !== '' ? entry.provider : 'qwencloud'
      const providerMismatch = Boolean(currentProvider && entryProvider !== currentProvider)
      const providerName = entry.providerLabel ?? (entryProvider === 'openai' ? 'OpenAI Images' : 'QwenCloud Qwen Image 3.0')
      const providerMismatchId = `dsh-imaging-provider-${String(entry.id).replace(/[^A-Za-z0-9_-]/g, '')}`
      const canRerun = !busy && !missingSources && !providerMismatch
      const canEdit = !busy && hasPreview && !providerMismatch
      const missingSourcesId = `dsh-imaging-missing-${String(entry.id).replace(/[^A-Za-z0-9_-]/g, '')}`
      const describedBy = [missingSources ? missingSourcesId : null, providerMismatch ? providerMismatchId : null].filter(Boolean).join(' ') || undefined
      const metaParts = [providerName, entry.model, entry.size].filter(Boolean)
      const referenceCount = Array.isArray(entry.sourceImages) ? entry.sourceImages.length : 0
      return h('article', { className: `dsh-imaging-card is-${entry.kind === 'edit' ? 'edit' : 'generate'}` },
          h('div', { className: 'dsh-imaging-media' },
          hasPreview
            ? h('button', {
              type: 'button',
              className: 'dsh-imaging-open',
              title: t('Open full image'),
              'aria-label': t('Open full image'),
              onClick: () => onView(entry, firstIndex),
            },
              h('img', {
                src: imageUrl(entry.id, firstIndex, true),
                alt: t('Preview of {prompt}', { prompt: String(entry.prompt ?? '').slice(0, 120) }),
                loading: 'lazy',
                decoding: 'async',
              }))
            : h('span', null, allMissing ? t('Image no longer exists on disk.') : t('No local preview')),
          images.length > 1 ? h('span', { className: 'dsh-imaging-count' }, `${images.length}×`) : null,
        ),
        availableImages.length > 1
          ? h('div', { className: 'dsh-imaging-thumbs', role: 'group', 'aria-label': t('Images in this record') },
            availableImages.map((item, position) => h('button', {
              key: item.index,
              type: 'button',
              className: 'dsh-imaging-thumb',
              title: t('Open full image'),
              'aria-label': t('View image {index} of {count}', { index: position + 1, count: availableImages.length }),
              onClick: () => onView(entry, item.index),
            },
              h('img', {
                src: imageUrl(entry.id, item.index, true),
                alt: '',
                loading: 'lazy',
                decoding: 'async',
              }))))
          : null,
        h('div', { className: 'dsh-imaging-card-body' },
          h('div', { className: 'dsh-imaging-card-top' },
            h('span', { className: 'dsh-imaging-kind dsh-imaging-kind-category' }, entry.kind === 'edit' ? t('Edited') : t('Generated')),
            isHidden ? h('span', { className: 'dsh-imaging-kind' }, t('Hidden')) : null,
            h('span', { className: 'dsh-imaging-date', title: entry.createdAt ?? '' }, formatDate(entry.createdAt)),
          ),
          h('p', { className: 'dsh-imaging-prompt', title: entry.prompt ?? '' }, entry.prompt ?? ''),
          metaParts.length > 0 ? h('p', { className: 'dsh-imaging-meta' }, metaParts.join(' · ')) : null,
          entry.kind === 'edit' && referenceCount > 0
            ? h('p', { className: 'dsh-imaging-meta dsh-imaging-reference' }, t('Reference images: {count}', { count: referenceCount }))
            : null,
          missingSources
            ? h('p', { id: missingSourcesId, className: 'dsh-imaging-meta' }, t('Reference image files are missing; this edit cannot be rerun.'))
            : null,
          providerMismatch
            ? h('p', { id: providerMismatchId, className: 'dsh-imaging-meta' }, t('Created with {provider}. Switch to that provider in settings to rerun or edit this entry.', { provider: providerName }))
            : null,
          h('div', { className: 'dsh-imaging-actions' },
            h('button', {
              type: 'button',
              className: 'dsh-imaging-btn',
              disabled: Boolean(busy),
              onClick: () => onCopy(entry),
            },
              copiedPromptId === entry.id
                ? h(React.Fragment, null,
                  h('span', { className: 'dsh-imaging-button-check', 'aria-hidden': true }, '✓'),
                  t('Copied'))
                : t('Copy prompt')),
            h('button', {
              type: 'button',
              className: 'dsh-imaging-btn',
              disabled: Boolean(busy),
              'aria-disabled': !canRerun ? 'true' : undefined,
              'aria-describedby': describedBy,
              onClick: () => { if (canRerun) onRerun(entry) },
            }, rerunBusy ? t('Running…') : entry.kind === 'edit' ? t('Run edit again') : t('Generate again')),
            h('button', {
              type: 'button',
              className: 'dsh-imaging-btn',
              disabled: Boolean(busy) || !hasPreview,
              'aria-disabled': providerMismatch ? 'true' : undefined,
              'aria-describedby': providerMismatch ? providerMismatchId : undefined,
              'aria-expanded': editing,
              onClick: () => { if (canEdit) { editing ? onCancelEdit() : onStartEdit(entry) } },
            }, t('Edit this image')),
            isHidden
              ? h('button', {
                type: 'button',
                className: 'dsh-imaging-btn',
                disabled: Boolean(busy),
                onClick: () => { if (!busy) onRestore(entry) },
              }, restoreBusy ? t('Restoring…') : t('Restore to gallery'))
              : null,
            h('button', {
              type: 'button',
              className: 'dsh-imaging-btn is-danger',
              disabled: Boolean(busy),
              'aria-expanded': deleting,
              onClick: () => { if (!busy) { deleting ? onCancelDelete() : onAskDelete(entry) } },
            }, t('Delete')),
          ),
          editing ? h('form', { className: 'dsh-imaging-edit-form', onSubmit: event => { event.preventDefault(); onEdit(entry, selectedEditIndex) } },
            availableImages.length > 1
              ? h('div', { className: 'dsh-imaging-edit-source' },
                h('span', { className: 'dsh-imaging-label' }, t('Source image')),
                h('div', { className: 'dsh-imaging-edit-source-options', role: 'group', 'aria-label': t('Source image') },
                  availableImages.map((item, position) => h('button', {
                    key: item.index,
                    type: 'button',
                    className: `dsh-imaging-edit-source-option${selectedEditIndex === item.index ? ' is-selected' : ''}`,
                    title: t('Use image {index} as edit source', { index: position + 1 }),
                    'aria-label': t('Use image {index} as edit source', { index: position + 1 }),
                    'aria-pressed': selectedEditIndex === item.index,
                    disabled: Boolean(busy),
                    onClick: () => onSelectEditImage(item.index),
                  },
                    h('img', {
                      src: imageUrl(entry.id, item.index, true),
                      alt: '',
                      loading: 'lazy',
                      decoding: 'async',
                    }),
                    h('span', { className: 'dsh-imaging-edit-source-index', 'aria-hidden': true }, String(position + 1)),
                  )),
                ),
              )
              : null,
            h('label', { className: 'dsh-imaging-field' },
              h('span', { className: 'dsh-imaging-label' }, t('Describe how to change this image…')),
              h('textarea', {
                className: 'dsh-imaging-textarea',
                value: editPrompt,
                placeholder: t('Describe how to change this image…'),
                'aria-label': t('Describe how to change this image…'),
                disabled: Boolean(busy),
                onChange: event => setEditPrompt(event.target.value),
              }),
            ),
            h('p', { className: 'dsh-imaging-meta' }, t('Uses {model} at {size}.', { model: entry.model ?? '', size: entry.size ?? '' })),
            h('div', { className: 'dsh-imaging-actions' },
              h('button', { type: 'submit', className: 'dsh-imaging-btn is-primary', disabled: Boolean(busy) || editPrompt.trim() === '' }, editBusy ? t('Generating edit…') : t('Generate edit')),
              h('button', { type: 'button', className: 'dsh-imaging-btn', disabled: Boolean(busy), onClick: onCancelEdit }, t('Cancel')),
            ),
          ) : null,
          deleting ? h('div', { className: 'dsh-imaging-delete' },
            h('p', { className: 'dsh-imaging-meta' }, t(isHidden
              ? 'This record is hidden from the gallery. Deleting it and its local files is permanent. DSH preview copies are managed separately.'
              : 'Hiding a record keeps local image files. Deleting the record and files is permanent. DSH preview copies are managed separately.')),
            h('div', { className: 'dsh-imaging-actions' },
              !isHidden
                ? h('button', { type: 'button', className: 'dsh-imaging-btn', disabled: Boolean(busy), onClick: () => onDelete(entry, 'record') }, t('Hide record, keep files'))
                : null,
              h('button', { type: 'button', className: 'dsh-imaging-btn is-danger', disabled: Boolean(busy), onClick: () => onDelete(entry, 'files') }, t('Delete record and files')),
              h('button', { type: 'button', className: 'dsh-imaging-btn', disabled: Boolean(busy), onClick: onCancelDelete }, t('Cancel')),
            ),
          ) : null,
        ),
      )
    }

    function ImageViewer({ entry, initialIndex, call, currentProvider, onEditImage, t, onClose }) {
      const images = Array.isArray(entry.images) ? entry.images : []
      const availableImages = images
        .map((image, index) => ({ image, index }))
        .filter(item => item.image && item.image.exists && typeof item.image.path === 'string')
      const entryProvider = typeof entry.provider === 'string' && entry.provider !== '' ? entry.provider : 'qwencloud'
      const canEdit = Boolean(onEditImage) && !(currentProvider && entryProvider !== currentProvider)
      const [imageIndex, setImageIndex] = useState(initialIndex)
      const [busyAction, setBusyAction] = useState('')
      const [buttonFeedback, setButtonFeedback] = useState('')
      const [actionError, setActionError] = useState('')
      const [liveMessage, setLiveMessage] = useState('')
      const [compare, setCompare] = useState(false)

      useEffect(() => {
        const onKeyDown = event => {
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            if (compare) {
              setCompare(false)
              return
            }
            onClose()
            return
          }
          if (compare) return
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
          const position = availableImages.findIndex(item => item.index === imageIndex)
          if (position < 0 || availableImages.length < 2) return
          event.preventDefault()
          event.stopPropagation()
          const next = (position + (event.key === 'ArrowRight' ? 1 : -1) + availableImages.length) % availableImages.length
          setImageIndex(availableImages[next].index)
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
      }, [availableImages, imageIndex, onClose, compare])

      useEffect(() => {
        setButtonFeedback('')
        setActionError('')
        setLiveMessage('')
      }, [imageIndex])

      useEffect(() => {
        if (!buttonFeedback) return undefined
        const timer = setTimeout(() => setButtonFeedback(''), 1800)
        return () => clearTimeout(timer)
      }, [buttonFeedback])

      const position = availableImages.findIndex(item => item.index === imageIndex)
      const current = position >= 0 ? availableImages[position] : availableImages[0]
      if (!current) return null
      const currentPosition = position >= 0 ? position : 0
      const move = step => {
        if (availableImages.length < 2) return
        const next = (currentPosition + step + availableImages.length) % availableImages.length
        setImageIndex(availableImages[next].index)
      }

      const copyImage = async () => {
        if (busyAction) return
        setBusyAction('copy')
        setActionError('')
        setButtonFeedback('')
        setLiveMessage('')
        try {
          await copyImageFromUrl(imageUrl(entry.id, current.index))
          setButtonFeedback('copy')
          setLiveMessage(t('Image copied to clipboard.'))
        } catch (err) {
          setActionError(t('Could not copy image: {error}', { error: errorText(err) }))
        } finally {
          setBusyAction('')
        }
      }

      const showInFolder = async () => {
        if (busyAction) return
        setBusyAction('reveal')
        setActionError('')
        setButtonFeedback('')
        setLiveMessage('')
        try {
          await call('history/reveal', { entryId: entry.id, imageIndex: current.index })
        } catch (err) {
          setActionError(t('Could not show in folder: {error}', { error: errorText(err) }))
        } finally {
          setBusyAction('')
        }
      }

      const downloadOriginal = async () => {
        if (busyAction) return
        setBusyAction('download')
        setActionError('')
        setButtonFeedback('')
        setLiveMessage('')
        try {
          await downloadImageFromUrl(
            imageUrl(entry.id, current.index),
            current.image.fileName || `image-${current.index + 1}`,
          )
          setButtonFeedback('download')
          setLiveMessage(t('Download started.'))
        } catch (err) {
          setActionError(t('Could not download image: {error}', { error: errorText(err) }))
        } finally {
          setBusyAction('')
        }
      }

      return h('div', {
        className: 'dsh-imaging-viewer-backdrop',
        onClick: event => { if (event.target === event.currentTarget) onClose() },
      },
        h('div', {
          className: 'dsh-imaging-viewer',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-label': t('Image viewer'),
        },
          h('div', { className: 'dsh-imaging-viewer-top' },
            h('span', { className: 'dsh-imaging-viewer-count' },
              compare
                ? t('{count} variants', { count: availableImages.length })
                : t('Image {current} of {total}', { current: currentPosition + 1, total: availableImages.length })),
            h('div', { className: 'dsh-imaging-viewer-actions' },
              !compare
                ? h(React.Fragment, null,
                  h('button', {
                    type: 'button',
                    className: 'dsh-imaging-btn',
                    disabled: Boolean(busyAction),
                    onClick: copyImage,
                  },
                    busyAction === 'copy'
                      ? t('Copying…')
                      : buttonFeedback === 'copy'
                        ? h(React.Fragment, null,
                          h('span', { className: 'dsh-imaging-button-check', 'aria-hidden': true }, '✓'),
                          t('Copied'))
                        : t('Copy image')),
                  h('button', {
                    type: 'button',
                    className: 'dsh-imaging-btn',
                    disabled: Boolean(busyAction),
                    onClick: showInFolder,
                  }, busyAction === 'reveal' ? t('Opening folder…') : t('Show in folder')),
                  h('button', {
                    type: 'button',
                    className: 'dsh-imaging-btn',
                    disabled: Boolean(busyAction),
                    onClick: downloadOriginal,
                  }, busyAction === 'download'
                    ? t('Downloading…')
                    : buttonFeedback === 'download'
                      ? t('Download started')
                      : t('Download original')),
                  canEdit
                    ? h('button', {
                      type: 'button',
                      className: 'dsh-imaging-btn',
                      disabled: Boolean(busyAction),
                      onClick: () => onEditImage(entry, current.index),
                    }, t('Edit this image'))
                    : null,
                )
                : null,
              availableImages.length > 1
                ? h('button', {
                  type: 'button',
                  className: 'dsh-imaging-btn',
                  'aria-pressed': compare,
                  onClick: () => setCompare(value => !value),
                }, compare ? t('Back to single view') : t('Compare variants'))
                : null,
            ),
            h('button', {
              type: 'button',
              className: 'dsh-imaging-viewer-close',
              autoFocus: true,
              title: t('Close image viewer'),
              'aria-label': t('Close image viewer'),
              onClick: onClose,
            }, '×'),
          ),
          actionError
            ? h('p', { className: 'dsh-imaging-viewer-error', role: 'alert' }, actionError)
            : null,
          h('span', { className: 'dsh-imaging-sr-only', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' }, liveMessage),
          h('div', { className: `dsh-imaging-viewer-stage${compare ? ' is-compare' : ''}` },
            compare
              ? h('div', { className: 'dsh-imaging-compare-grid' },
                availableImages.map((item, position) => h('div', {
                  key: item.index,
                  className: 'dsh-imaging-compare-item',
                },
                  h('button', {
                    type: 'button',
                    className: 'dsh-imaging-compare-open',
                    title: t('Open full image'),
                    'aria-label': t('View image {index} of {count}', { index: position + 1, count: availableImages.length }),
                    onClick: () => {
                      setImageIndex(item.index)
                      setCompare(false)
                    },
                  },
                    h('img', {
                      src: imageUrl(entry.id, item.index),
                      alt: t('Preview of {prompt}', { prompt: String(entry.prompt ?? '').slice(0, 120) }),
                      decoding: 'async',
                    }),
                  ),
                  h('div', { className: 'dsh-imaging-compare-meta' },
                    h('span', null, t('Image {current} of {total}', { current: position + 1, total: availableImages.length })),
                    canEdit
                      ? h('button', {
                        type: 'button',
                        className: 'dsh-imaging-btn',
                        onClick: () => onEditImage(entry, item.index),
                      }, t('Edit this image'))
                      : null,
                  ),
                )),
              )
              : h(React.Fragment, null,
                availableImages.length > 1
                  ? h('button', {
                    type: 'button',
                    className: 'dsh-imaging-viewer-nav is-prev',
                    title: t('Previous image'),
                    'aria-label': t('Previous image'),
                    onClick: () => move(-1),
                  }, '‹')
                  : null,
                h('img', {
                  className: 'dsh-imaging-viewer-img',
                  src: imageUrl(entry.id, current.index),
                  alt: t('Preview of {prompt}', { prompt: String(entry.prompt ?? '').slice(0, 120) }),
                  decoding: 'async',
                }),
                availableImages.length > 1
                  ? h('button', {
                    type: 'button',
                    className: 'dsh-imaging-viewer-nav is-next',
                    title: t('Next image'),
                    'aria-label': t('Next image'),
                    onClick: () => move(1),
                  }, '›')
                  : null,
              ),
          ),
          h('p', { className: 'dsh-imaging-viewer-prompt' }, entry.prompt ?? ''),
        ),
      )
    }

    function ImagingPanel({ call, t }) {
      const [status, setStatus] = useState(null)
      const [history, setHistory] = useState(null)
      const [loading, setLoading] = useState(true)
      const [loadingMore, setLoadingMore] = useState(false)
      const [error, setError] = useState('')
      const [notice, setNotice] = useState(null)
      const [busy, setBusy] = useState('')
      const [editingId, setEditingId] = useState(null)
      const [editPrompt, setEditPrompt] = useState('')
      const [editImageIndex, setEditImageIndex] = useState(0)
      const [deletingId, setDeletingId] = useState(null)
      const [showHidden, setShowHidden] = useState(false)
      const [searchInput, setSearchInput] = useState('')
      const [query, setQuery] = useState('')
      const [kindFilter, setKindFilter] = useState('')
      const [providerFilter, setProviderFilter] = useState('')
      const [viewer, setViewer] = useState(null)
      const [copiedPromptId, setCopiedPromptId] = useState(null)
      const [promptLiveMessage, setPromptLiveMessage] = useState('')

      const firstAvailableImageIndex = entry => {
        const images = Array.isArray(entry?.images) ? entry.images : []
        const index = images.findIndex(image => image && image.exists && typeof image.path === 'string')
        return index >= 0 ? index : 0
      }

      const load = useCallback(async (quiet = false) => {
        if (!quiet) setLoading(true)
        try {
          const [nextStatus, nextHistory] = await Promise.all([
            call('status'),
            call('history/list', {
              limit: GALLERY_PAGE_SIZE,
              offset: 0,
              includeHidden: showHidden,
              query,
              kind: kindFilter,
              provider: providerFilter,
            }),
          ])
          setStatus(nextStatus)
          setHistory(nextHistory)
          setError('')
        } catch (err) {
          setError(errorText(err))
        } finally {
          if (!quiet) setLoading(false)
        }
      }, [call, showHidden, query, kindFilter, providerFilter])

      useEffect(() => {
        const timer = setTimeout(() => setQuery(searchInput.trim()), 250)
        return () => clearTimeout(timer)
      }, [searchInput])

      useEffect(() => {
        if (!copiedPromptId) return undefined
        const timer = setTimeout(() => setCopiedPromptId(null), 1800)
        return () => clearTimeout(timer)
      }, [copiedPromptId])

      useEffect(() => {
        void load()
        const onFocus = () => { void load(true) }
        window.addEventListener('focus', onFocus)
        return () => window.removeEventListener('focus', onFocus)
      }, [load])

      const loadMore = async () => {
        if (!history || loadingMore || history.entries.length >= history.total) return
        setLoadingMore(true)
        setNotice(null)
        try {
          const next = await call('history/list', {
            limit: GALLERY_PAGE_SIZE,
            offset: history.entries.length,
            includeHidden: showHidden,
            query,
            kind: kindFilter,
            provider: providerFilter,
          })
          setHistory(previous => {
            if (!previous) return next
            const seen = new Set(previous.entries.map(entry => entry.id))
            const entries = [...previous.entries]
            for (const entry of next.entries) {
              if (!seen.has(entry.id)) {
                seen.add(entry.id)
                entries.push(entry)
              }
            }
            return { ...next, entries, returned: entries.length, hasMore: entries.length < next.total }
          })
        } catch (err) {
          setNotice({ tone: 'error', text: t('Could not load more history: {error}', { error: errorText(err) }) })
        } finally {
          setLoadingMore(false)
        }
      }

      const copyPrompt = async (entry) => {
        setCopiedPromptId(null)
        setPromptLiveMessage('')
        setNotice(null)
        try {
          await copyText(entry.prompt ?? '')
          setCopiedPromptId(entry.id)
          setPromptLiveMessage(t('Prompt copied.'))
        } catch (err) {
          setNotice({ tone: 'error', text: t('Could not copy prompt: {error}', { error: errorText(err) }) })
        }
      }

      const runAction = async (key, action, successText) => {
        setBusy(key)
        setNotice(null)
        try {
          const value = await action()
          setNotice({ tone: 'success', text: successText })
          await load(true)
          return { ok: true, value }
        } catch (err) {
          setNotice({ tone: 'error', text: errorText(err) })
          return { ok: false }
        } finally {
          setBusy('')
        }
      }

      const rerun = async (entry) => {
        const message = entry.kind === 'edit' ? t('Edit ran again.') : t('Image generated again.')
        await runAction(`rerun:${entry.id}`, () => call('history/rerun', { entryId: entry.id }), message)
      }

      const edit = async (entry, imageIndex = 0) => {
        if (editPrompt.trim() === '') {
          setNotice({ tone: 'error', text: t('Enter an editing instruction.') })
          return
        }
        const result = await runAction(
          `edit:${entry.id}`,
          () => call('history/edit', { entryId: entry.id, imageIndex, prompt: editPrompt.trim() }),
          t('Edit created.'),
        )
        if (result.ok) {
          setEditingId(null)
          setEditPrompt('')
          setEditImageIndex(0)
        }
      }

      const editFromViewer = (entry, imageIndex) => {
        setViewer(null)
        setEditingId(entry.id)
        setEditPrompt('')
        setEditImageIndex(imageIndex)
        setNotice(null)
      }

      const askDelete = (entry) => {
        setDeletingId(entry.id)
        setEditingId(null)
        setEditPrompt('')
        setEditImageIndex(0)
        setNotice(null)
      }

      const deleteRecord = async (entry, mode) => {
        setBusy(`delete:${entry.id}`)
        setNotice(null)
        try {
          const result = await call('history/delete', {
            entryId: entry.id,
            deleteFiles: mode === 'files',
          })
          setDeletingId(null)
          if (editingId === entry.id) {
            setEditingId(null)
            setEditPrompt('')
            setEditImageIndex(0)
          }
          await load(true)
          const unremoved = (result.failedFiles?.length ?? 0) + (result.skippedFiles?.length ?? 0)
          if (mode === 'files' && unremoved > 0) {
            setNotice({
              tone: 'error',
              text: t('Record deleted, but {count} local image file(s) could not be removed. Remove them manually if needed.', { count: unremoved }),
            })
          } else if (mode === 'files') {
            setNotice({
              tone: 'success',
              text: t('Record and {count} local image file(s) removed, freeing {size}. DSH previews remain.', {
                count: result.deletedFiles?.length ?? 0,
                size: formatBytes(result.freedBytes ?? 0),
              }),
            })
          } else {
            setNotice({ tone: 'success', text: t('Record hidden from the gallery. Local image files were kept.') })
          }
        } catch (err) {
          setNotice({ tone: 'error', text: t('Could not delete record: {error}', { error: errorText(err) }) })
        } finally {
          setBusy('')
        }
      }

      const restoreRecord = async (entry) => {
        setBusy(`restore:${entry.id}`)
        setNotice(null)
        try {
          await call('history/unhide', { entryId: entry.id })
          setDeletingId(null)
          await load(true)
          setNotice({ tone: 'success', text: t('Record restored to the gallery.') })
        } catch (err) {
          setNotice({ tone: 'error', text: t('Could not restore record: {error}', { error: errorText(err) }) })
        } finally {
          setBusy('')
        }
      }

      const clearSearch = () => {
        setSearchInput('')
        setQuery('')
      }

      const clearFilters = () => {
        setSearchInput('')
        setQuery('')
        setKindFilter('')
        setProviderFilter('')
      }

      const hasActiveFilters = query !== '' || kindFilter !== '' || providerFilter !== ''
      const providerOptions = Array.isArray(history?.providers) ? history.providers : []
      const typeOptions = [
        { value: '', label: t('All types'), tone: '' },
        { value: 'generate', label: t('Generated'), tone: 'generate' },
        { value: 'edit', label: t('Edited'), tone: 'edit' },
      ]

      return h('div', { className: 'dsh-imaging-root' },
        h('style', null, CSS),
        h('span', { className: 'dsh-imaging-sr-only', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' }, promptLiveMessage),
        h('div', { className: 'dsh-imaging-wrap' },
          h('div', { className: 'dsh-imaging-head' },
            h('div', null,
              h('h1', null, t('Imaging')),
              h('p', { className: 'dsh-imaging-sub' }, status ? t('{provider} · {model}', { provider: status.providerLabel ?? status.provider, model: status.model }) : t('Image studio')),
              history?.storage
                ? h('p', { className: 'dsh-imaging-sub' }, t('Local image storage: {size} ({count} files)', {
                  size: formatBytes(history.storage.imagesBytes),
                  count: history.storage.imageCount,
                }))
                : null,
            ),
            h('div', { className: 'dsh-imaging-spacer' }),
            h('button', { type: 'button', className: 'dsh-imaging-btn', disabled: loading, onClick: () => { void load() } }, t('Refresh')),
          ),
          status && !status.keyReady
            ? h('div', { className: 'dsh-imaging-banner is-error', role: 'status' }, t('No API key found under {ref}. Configure it in DSH credentials, or change the reference in the plugin settings.', { ref: status.apiKeyEnv }))
            : null,
          notice ? h('div', { className: `dsh-imaging-banner ${notice.tone === 'error' ? 'is-error' : 'is-success'}`, role: 'status', 'aria-live': 'polite' }, notice.text) : null,
          error ? h(ErrorBanner, { text: t('Refresh failed: {error}', { error }), onRetry: () => { void load() }, retryLabel: t('Refresh') }) : null,
          loading && !history
            ? h('p', { className: 'dsh-imaging-help' }, t('Loading…'))
            : history
              ? h(React.Fragment, null,
                history.manifestTotal > 0
                  ? h('div', { className: 'dsh-imaging-toolbar' },
                    h('div', { className: 'dsh-imaging-toolbar-field is-search' },
                      h('span', { className: 'dsh-imaging-label' }, t('Search')),
                      h('div', { className: 'dsh-imaging-search-row' },
                        h('input', {
                          className: 'dsh-imaging-input',
                          type: 'search',
                          value: searchInput,
                          maxLength: 200,
                          placeholder: t('Search prompts…'),
                          'aria-label': t('Search prompts…'),
                          onChange: event => setSearchInput(event.target.value),
                        }),
                        searchInput !== '' || query !== ''
                          ? h('button', { type: 'button', className: 'dsh-imaging-btn', onClick: clearSearch }, t('Clear search'))
                          : null,
                      ),
                    ),
                    h('div', { className: 'dsh-imaging-toolbar-field is-type' },
                      h('span', { className: 'dsh-imaging-label' }, t('Type')),
                      h('div', { className: 'dsh-imaging-type-filter', role: 'group', 'aria-label': t('Type') },
                        typeOptions.map(option => h('button', {
                          key: option.value || 'all',
                          type: 'button',
                          className: `dsh-imaging-type-option${option.tone ? ` is-${option.tone}` : ''}${kindFilter === option.value ? ' is-selected' : ''}`,
                          'aria-pressed': kindFilter === option.value,
                          onClick: () => setKindFilter(option.value),
                        },
                          option.tone ? h('span', { className: 'dsh-imaging-type-dot', 'aria-hidden': true }) : null,
                          option.label,
                        )),
                      ),
                    ),
                    providerOptions.length > 1 || providerFilter !== ''
                      ? h('label', { className: 'dsh-imaging-toolbar-field is-filter' },
                        h('span', { className: 'dsh-imaging-label' }, t('Provider')),
                        h('select', {
                          className: 'dsh-imaging-select',
                          value: providerFilter,
                          onChange: event => setProviderFilter(event.target.value),
                        },
                          h('option', { value: '' }, t('All providers')),
                          providerOptions.map(option => h('option', { key: option.id, value: option.id }, option.label ?? option.id)),
                        ),
                      )
                      : null,
                  )
                  : null,
                history.entries.length === 0
                  ? h('div', { className: 'dsh-imaging-empty' },
                    hasActiveFilters
                      ? h(React.Fragment, null,
                        h('h2', null, t('No matching images')),
                        h('p', null, t('Try a different search or clear the filters.')),
                        h('div', { className: 'dsh-imaging-empty-actions' },
                          h('button', { type: 'button', className: 'dsh-imaging-btn is-primary', onClick: clearFilters }, t('Clear filters')),
                        ),
                      )
                      : history.manifestTotal === 0
                        ? h(React.Fragment, null,
                          h('h2', null, t('No images yet')),
                          h('p', null, t('Use imaging_generate or imaging_edit in a chat, or run a prompt from this gallery. Generated and edited images will appear here.')),
                        )
                        : h(React.Fragment, null,
                          h('h2', null, t('No visible images')),
                          h('p', null, t('Hidden records are still available. Use Show hidden to see them.')),
                        ),
                  )
                  : h('div', { className: 'dsh-imaging-grid' },
                    history.entries.map(entry => h(HistoryCard, {
                      key: entry.id,
                      entry,
                      t,
                      busy,
                      copiedPromptId,
                      editingId,
                      editImageIndex,
                      editPrompt,
                      setEditPrompt,
                      onCopy: copyPrompt,
                      onRerun: rerun,
                      onStartEdit: item => { setEditingId(item.id); setEditPrompt(''); setEditImageIndex(firstAvailableImageIndex(item)); setNotice(null) },
                      onCancelEdit: () => { setEditingId(null); setEditPrompt(''); setEditImageIndex(0) },
                      onSelectEditImage: setEditImageIndex,
                      onEdit: edit,
                      currentProvider: status?.provider,
                      onView: (entry, imageIndex) => setViewer({ entry, imageIndex }),
                      deletingId,
                      onAskDelete: askDelete,
                      onCancelDelete: () => setDeletingId(null),
                      onDelete: deleteRecord,
                      onRestore: restoreRecord,
                    })),
                  ),
                h('div', { className: 'dsh-imaging-foot' },
                  history.total > 0
                    ? h('span', null, history.entries.length < history.total
                      ? (hasActiveFilters
                        ? t('Showing latest {shown} of {total} matching records.', { shown: history.entries.length, total: history.total })
                        : t('Showing latest {shown} of {total} records.', { shown: history.entries.length, total: history.total }))
                      : (hasActiveFilters
                        ? history.total === 1
                          ? t('1 matching record')
                          : t('{count} matching records', { count: history.total })
                        : history.total === 1
                          ? t('1 history record')
                          : t('{count} history records', { count: history.total })))
                    : null,
                  history.entries.length < history.total
                    ? h('button', {
                      type: 'button',
                      className: 'dsh-imaging-btn',
                      disabled: loadingMore || loading,
                      onClick: () => { void loadMore() },
                    }, loadingMore ? t('Loading more…') : t('Load more'))
                    : null,
                  showHidden || history.hiddenCount > 0
                    ? h('button', {
                      type: 'button',
                      className: 'dsh-imaging-btn',
                      disabled: loading || loadingMore,
                      onClick: () => setShowHidden(previous => !previous),
                    }, showHidden ? t('Show visible only') : t('Show hidden ({count})', { count: history.hiddenCount }))
                    : null,
                ),
              )
              : null,
        ),
        viewer
          ? h(ImageViewer, {
            key: `${viewer.entry.id}:${viewer.imageIndex}`,
            entry: viewer.entry,
            initialIndex: viewer.imageIndex,
            call,
            currentProvider: status?.provider,
            onEditImage: editFromViewer,
            t,
            onClose: () => setViewer(null),
          })
          : null,
      )
    }

    function ImagingIcon(props) {
      const size = props && typeof props.size === 'number' ? props.size : 20
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
        style: { display: 'block', flex: '0 0 auto' },
      },
        h('rect', { x: 3.5, y: 5, width: 17, height: 14, rx: 3, stroke: 'currentColor', strokeWidth: 1.7 }),
        h('circle', { cx: 8.3, cy: 9.4, r: 1.3, fill: 'currentColor' }),
        h('path', { d: 'M5 16.5l3.7-4 2.6 2.7 2.4-2.8 5.3 4.1', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }),
        h('path', { d: 'M18.2 2.6l.7 1.7 1.7.7-1.7.7-.7 1.7-.7-1.7-1.7-.7 1.7-.7z', fill: 'currentColor' }),
      )
    }

    function toDraft(config) {
      return {
        provider: config.provider ?? DEFAULT_PROVIDER,
        baseURL: config.baseURL ?? '',
        model: config.model ?? MODELS[0],
        apiKeyEnv: config.apiKeyEnv ?? DEFAULT_KEY_REF,
        outputDir: config.outputDir ?? '',
        timeoutMs: String(config.timeoutMs ?? 600000),
        rateLimitRetries: String(config.rateLimitRetries ?? 2),
      }
    }

    function normalizeBaseForCompare(value) {
      return String(value ?? '').trim().replace(/\/+$/, '')
    }

    function normalizePathForCompare(value) {
      let path = String(value ?? '').trim().replace(/\\/g, '/')
      if (/^[A-Za-z]:\//.test(path)) path = path[0].toLowerCase() + path.slice(1)
      if (path.startsWith('//')) path = path.toLowerCase()
      while (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1)
      return path
    }

    function sameConfig(config, target) {
      return normalizeBaseForCompare(config.baseURL) === normalizeBaseForCompare(target.baseURL)
        && String(config.provider ?? '') === String(target.provider ?? '')
        && String(config.model ?? '') === String(target.model ?? '')
        && String(config.apiKeyEnv ?? '').trim() === String(target.apiKeyEnv ?? '').trim()
        && Number(config.timeoutMs) === Number(target.timeoutMs)
        && Number(config.rateLimitRetries) === Number(target.rateLimitRetries)
        && normalizePathForCompare(config.outputDir) === normalizePathForCompare(target.outputDir)
    }

    function ImagingConfigPage({ call, view, t }) {
      const [draft, setDraft] = useState({
        provider: DEFAULT_PROVIDER,
        baseURL: '',
        model: MODELS[0],
        apiKeyEnv: DEFAULT_KEY_REF,
        outputDir: '',
        timeoutMs: '600000',
        rateLimitRetries: '2',
      })
      const [meta, setMeta] = useState(null)
      const [loading, setLoading] = useState(true)
      const [saving, setSaving] = useState(false)
      const [error, setError] = useState('')
      const [notice, setNotice] = useState(null)
      const [apiKey, setApiKey] = useState('')
      const [keyBusy, setKeyBusy] = useState('')
      const [confirmClearKey, setConfirmClearKey] = useState(false)

      const load = useCallback(async (quiet = false) => {
        if (!quiet) setLoading(true)
        try {
          const value = await call('config/get')
          setMeta(value)
          setDraft(toDraft(value.config ?? {}))
          setApiKey('')
          setConfirmClearKey(false)
          setError('')
        } catch (err) {
          setError(errorText(err))
        } finally {
          if (!quiet) setLoading(false)
        }
      }, [call])

      useEffect(() => {
        void load()
      }, [load])

      const update = (field, value) => {
        setDraft(previous => ({ ...previous, [field]: value }))
        if (field === 'apiKeyEnv') {
          setApiKey('')
          setConfirmClearKey(false)
        }
        setNotice(null)
      }

      const waitForSaved = async (target, attempts = 20) => {
        for (let attempt = 0; attempt < attempts; attempt += 1) {
          await sleep(attempt === 0 ? 150 : 300)
          try {
            const value = await call('config/get')
            if (value && value.config && sameConfig(value.config, target)) {
              setMeta(value)
              setDraft(toDraft(value.config))
              setApiKey('')
              setConfirmClearKey(false)
              return true
            }
          } catch {
            // The plugin may still be reloading; keep polling briefly.
          }
        }
        return false
      }

      const save = async (event) => {
        event.preventDefault()
        if (!meta || meta.configEditable === false || saving) return
        const baseURL = draft.baseURL.trim()
        const apiKeyEnv = draft.apiKeyEnv.trim()
        const timeoutMs = Number(draft.timeoutMs)
        const rateLimitRetries = Number(draft.rateLimitRetries)
        const outputDir = draft.outputDir.trim()
        if (!baseURL) return setNotice({ tone: 'error', text: t('Base URL is required.') })
        if (!draft.model.trim()) return setNotice({ tone: 'error', text: t('Model is required.') })
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(apiKeyEnv)) {
          return setNotice({ tone: 'error', text: t('Credential reference must be a valid variable name (letters, digits and underscores).') })
        }
        if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 3600000) {
          return setNotice({ tone: 'error', text: t('Timeout must be an integer from 1000 to 3600000.') })
        }
        if (!Number.isInteger(rateLimitRetries) || rateLimitRetries < 0 || rateLimitRetries > 5) {
          return setNotice({ tone: 'error', text: t('429 retry limit must be an integer from 0 to 5.') })
        }
        const absoluteOutputDir = outputDir.startsWith('/')
          || /^[A-Za-z]:[\\/]/.test(outputDir)
          || outputDir.startsWith('\\\\')
        if (!absoluteOutputDir) {
          return setNotice({ tone: 'error', text: t('Output directory must be an absolute path.') })
        }
        const payload = {
          provider: draft.provider,
          baseURL,
          model: draft.model,
          apiKeyEnv,
          outputDir,
          timeoutMs,
          rateLimitRetries,
        }
        setSaving(true)
        setNotice(null)
        try {
          const result = await call('config/save', payload)
          const target = result && result.config ? result.config : payload
          const confirmed = await waitForSaved(target)
          if (confirmed) {
            setNotice({ tone: 'success', text: t('Settings saved. The plugin was reloaded.') })
          } else {
            setNotice({
              tone: 'error',
              text: t('Settings were sent, but reload confirmation failed. Reload the page or check the plugin configuration.'),
            })
            await load(true)
          }
        } catch (err) {
          if (err && err.code === 'imaging/network') {
            const confirmed = await waitForSaved(payload)
            if (confirmed) {
              setNotice({ tone: 'success', text: t('Settings saved. The plugin was reloaded.') })
            } else {
              setNotice({
                tone: 'error',
                text: t('Could not save settings: {error}', { error: errorText(err) }),
              })
              await load(true)
            }
          } else {
            setNotice({
              tone: 'error',
              text: t('Could not save settings: {error}', { error: errorText(err) }),
            })
            await load(true)
          }
        } finally {
          setSaving(false)
        }
      }

      const saveKey = async (event) => {
        event.preventDefault()
        if (!meta || meta.keyEditable === false || keyBusy) return
        if (draft.apiKeyEnv.trim() !== meta.config.apiKeyEnv) return
        const key = apiKey.trim()
        if (key === '') {
          setNotice({ tone: 'error', text: t('Enter an API key.') })
          return
        }
        setKeyBusy('save')
        setNotice(null)
        try {
          await call('config/key/set', { apiKey: key })
          setApiKey('')
          setConfirmClearKey(false)
          await load(true)
          setNotice({ tone: 'success', text: t('API key saved under {ref}.', { ref: meta.config.apiKeyEnv }) })
        } catch (err) {
          setNotice({ tone: 'error', text: t('Could not save API key: {error}', { error: errorText(err) }) })
        } finally {
          setKeyBusy('')
        }
      }

      const clearKey = async () => {
        if (!meta || meta.keyEditable === false || keyBusy) return
        setKeyBusy('clear')
        setNotice(null)
        try {
          await call('config/key/clear')
          setConfirmClearKey(false)
          setApiKey('')
          await load(true)
          setNotice({
            tone: 'success',
            text: t('Stored credential cleared under {ref}. If an environment fallback exists, it may still be used.', { ref: meta.config.apiKeyEnv }),
          })
        } catch (err) {
          setConfirmClearKey(false)
          setNotice({ tone: 'error', text: t('Could not clear API key: {error}', { error: errorText(err) }) })
        } finally {
          setKeyBusy('')
        }
      }

      const providers = meta && Array.isArray(meta.providers) ? meta.providers : []
      const currentProvider = providers.find(provider => provider.id === draft.provider) ?? providers[0]
      const changeProvider = (providerId) => {
        const nextProvider = providers.find(provider => provider.id === providerId)
        if (!nextProvider) return
        setDraft(previous => ({
          ...previous,
          provider: nextProvider.id,
          baseURL: nextProvider.defaultBaseURL,
          model: nextProvider.defaultModel,
          apiKeyEnv: nextProvider.defaultApiKeyEnv,
        }))
        setApiKey('')
        setConfirmClearKey(false)
        setNotice(null)
      }

      const referenceChanged = Boolean(meta && draft.apiKeyEnv.trim() !== meta.config.apiKeyEnv)
      const keyEditable = Boolean(meta && meta.keyEditable !== false && !referenceChanged)

      if (view !== 'page') {
        return h('span', null, t('Configure the image provider, model, endpoint, and retry policy.'))
      }

      return h('div', { className: 'dsh-imaging-config' },
        h('style', null, CSS),
        h('div', null,
          h('h2', { style: { margin: '0 0 6px', fontSize: '16px', fontWeight: 600 } }, t('Imaging settings')),
          h('p', { className: 'dsh-imaging-help', style: { margin: 0 } }, t('Configure the image provider, endpoint, default model, and retry policy. Saving settings reloads the plugin; the API key is saved separately in DSH credentials.')),
        ),
        notice ? h('div', { className: `dsh-imaging-banner ${notice.tone === 'error' ? 'is-error' : 'is-success'}`, role: 'status', 'aria-live': 'polite', style: { marginBottom: 0 } }, notice.text) : null,
        error ? h(ErrorBanner, { text: t('Could not load settings: {error}', { error }), onRetry: () => { void load() }, retryLabel: t('Reload') }) : null,
        loading && !meta
          ? h('p', { className: 'dsh-imaging-help' }, t('Loading…'))
          : meta
            ? h(React.Fragment, null,
              meta.configEditable === false
                ? h('div', { className: 'dsh-imaging-banner is-error', role: 'status', style: { marginBottom: 0 } }, t('Configuration cannot be saved in this profile because the configuration editor is unavailable.'))
                : null,
              h('form', { className: 'dsh-imaging-config-grid', onSubmit: save },
                h('label', { className: 'dsh-imaging-field is-wide' },
                  h('span', { className: 'dsh-imaging-label' }, t('Provider')),
                  h('select', { className: 'dsh-imaging-select', value: draft.provider, disabled: saving || meta.configEditable === false, onChange: event => changeProvider(event.target.value) },
                    providers.map(provider => h('option', { key: provider.id, value: provider.id }, provider.displayName ?? provider.id)),
                  ),
                ),
                h('label', { className: 'dsh-imaging-field is-wide' },
                  h('span', { className: 'dsh-imaging-label' }, t('Base URL')),
                  h('input', { className: 'dsh-imaging-input', type: 'url', value: draft.baseURL, disabled: saving || meta.configEditable === false, onChange: event => update('baseURL', event.target.value) }),
                ),
                h('label', { className: 'dsh-imaging-field' },
                  h('span', { className: 'dsh-imaging-label' }, t('Default model')),
                  currentProvider && currentProvider.allowCustomModel
                    ? h(React.Fragment, null,
                      h('input', { className: 'dsh-imaging-input', type: 'text', value: draft.model, disabled: saving || meta.configEditable === false, onChange: event => update('model', event.target.value) }),
                      h('span', { className: 'dsh-imaging-help' }, t('Suggested models: {models}', { models: (currentProvider.modelOptions ?? []).map(model => model.id).join(', ') })),
                    )
                    : h('select', { className: 'dsh-imaging-select', value: draft.model, disabled: saving || meta.configEditable === false, onChange: event => update('model', event.target.value) },
                      (currentProvider?.modelOptions ?? []).map(model => h('option', { key: model.id, value: model.id }, model.label ?? model.id)),
                    ),
                ),
                h('label', { className: 'dsh-imaging-field' },
                  h('span', { className: 'dsh-imaging-label' }, t('Credential reference')),
                  h('input', { className: 'dsh-imaging-input', type: 'text', value: draft.apiKeyEnv, disabled: saving || meta.configEditable === false, onChange: event => update('apiKeyEnv', event.target.value) }),
                ),
                h('label', { className: 'dsh-imaging-field is-wide' },
                  h('span', { className: 'dsh-imaging-label' }, t('Output directory')),
                  h('input', { className: 'dsh-imaging-input', type: 'text', value: draft.outputDir, disabled: saving || meta.configEditable === false, onChange: event => update('outputDir', event.target.value) }),
                ),
                h('label', { className: 'dsh-imaging-field' },
                  h('span', { className: 'dsh-imaging-label' }, t('Request timeout (ms)')),
                  h('input', { className: 'dsh-imaging-input', type: 'number', min: 1000, max: 3600000, step: 1000, value: draft.timeoutMs, disabled: saving || meta.configEditable === false, onChange: event => update('timeoutMs', event.target.value) }),
                ),
                h('label', { className: 'dsh-imaging-field' },
                  h('span', { className: 'dsh-imaging-label' }, t('429 retry limit')),
                  h('input', { className: 'dsh-imaging-input', type: 'number', min: 0, max: 5, step: 1, value: draft.rateLimitRetries, disabled: saving || meta.configEditable === false, onChange: event => update('rateLimitRetries', event.target.value) }),
                ),
                h('div', { className: 'dsh-imaging-config-actions', style: { gridColumn: '1 / -1' } },
                  h('button', { type: 'submit', className: 'dsh-imaging-btn is-primary', disabled: saving || meta.configEditable === false }, saving ? t('Saving…') : t('Save settings')),
                  h('button', { type: 'button', className: 'dsh-imaging-btn', disabled: saving, onClick: () => { void load() } }, t('Reload')),
                ),
              ),
              h('form', { className: 'dsh-imaging-inset', onSubmit: saveKey },
                h('h3', { style: { margin: 0, fontSize: '14px', fontWeight: 600 } }, t('API key')),
                h('div', { className: 'dsh-imaging-state' },
                  h('span', { className: `dsh-imaging-dot${meta.keyReady ? '' : ' is-missing'}` }),
                  h('span', null, meta.keyReady
                    ? t('Credential available under {ref}.', { ref: meta.config.apiKeyEnv })
                    : t('Credential missing under {ref}. Add it in DSH credentials before generating images.', { ref: meta.config.apiKeyEnv })),
                ),
                meta.keyMasked
                  ? h('div', { className: 'dsh-imaging-help' }, t('Stored credential preview: {masked}', { masked: meta.keyMasked }))
                  : null,
                h('label', { className: 'dsh-imaging-field' },
                  h('span', { className: 'dsh-imaging-label' }, t('API key')),
                  h('input', {
                    className: 'dsh-imaging-input',
                    type: 'password',
                    autoComplete: 'new-password',
                    value: apiKey,
                    placeholder: meta.keyReady ? t('Enter a new key to replace the stored one') : t('Enter the API key for this provider'),
                    disabled: keyBusy !== '' || !keyEditable,
                    onChange: event => { setApiKey(event.target.value); setNotice(null) },
                  }),
                ),
                h('div', { className: 'dsh-imaging-help' }, t('The API key is stored in the DSH credential store under {ref} and is never written to the plugin configuration or history. Saving replaces the credential used by every feature that shares this reference.', { ref: meta.config.apiKeyEnv })),
                referenceChanged
                  ? h('div', { className: 'dsh-imaging-help', role: 'status' }, t('Save settings first to apply the new credential reference before changing its key.'))
                  : null,
                meta.keyEditable === false
                  ? h('div', { className: 'dsh-imaging-banner is-error', role: 'status', style: { marginBottom: 0 } }, t('Credential storage is unavailable in this profile.'))
                  : null,
                confirmClearKey
                  ? h('div', { className: 'dsh-imaging-help', role: 'status' }, t('Clearing affects every feature that uses {ref}.', { ref: meta.config.apiKeyEnv }))
                  : null,
                h('div', { className: 'dsh-imaging-config-actions' },
                  h('button', { type: 'submit', className: 'dsh-imaging-btn is-primary', disabled: keyBusy !== '' || !keyEditable || apiKey.trim() === '' }, keyBusy === 'save' ? t('Saving key…') : t('Save key')),
                  meta.keyStored && !confirmClearKey
                    ? h('button', { type: 'button', className: 'dsh-imaging-btn', disabled: keyBusy !== '' || !keyEditable, onClick: () => setConfirmClearKey(true) }, t('Clear stored key'))
                    : null,
                  meta.keyStored && confirmClearKey
                    ? h('button', { type: 'button', className: 'dsh-imaging-btn', disabled: keyBusy !== '' || !keyEditable, onClick: () => { void clearKey() } }, t('Confirm clear'))
                    : null,
                  confirmClearKey
                    ? h('button', { type: 'button', className: 'dsh-imaging-btn', disabled: keyBusy !== '', onClick: () => setConfirmClearKey(false) }, t('Cancel'))
                    : null,
                ),
              ),
              h('div', { className: 'dsh-imaging-help' }, t('History file: {path}', { path: meta.historyFile ?? '' })),
            )
            : null,
      )
    }

    return {
      inject: ['locale', 'slots'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, 'en', EN), 'dsh-imaging: English dictionary')
        ctx.effect(() => ctx.locale.register(NS, 'zh', ZH), 'dsh-imaging: Chinese dictionary')
        const t = ctx.locale.bind(NS)
        const call = async (endpoint, payload) => {
          let response
          try {
            response = await fetch(`imaging-rpc/${endpoint}`, {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ payload: payload ?? null }),
            })
          } catch (error) {
            const err = new Error(error instanceof Error ? error.message : String(error))
            err.code = 'imaging/network'
            throw err
          }
          if (!response.ok) {
            const err = new Error(t('Request failed ({status}).', { status: String(response.status) }))
            err.code = response.status >= 500 ? 'imaging/network' : 'imaging/http'
            throw err
          }
          let result
          try {
            result = await response.json()
          } catch (error) {
            const err = new Error(error instanceof Error ? error.message : String(error))
            err.code = 'imaging/network'
            throw err
          }
          if (result?.ok !== true) {
            const err = new Error(result?.error?.message ?? t('Request failed.'))
            err.code = 'imaging/failed'
            throw err
          }
          return result.value
        }

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: 'imaging',
          locale: NS,
          inject: () => ({ call }),
        }, ImagingPanel))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: 'imaging',
          order: 30,
          locale: NS,
          label: () => t('Imaging'),
        }, ImagingIcon))
        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config',
          key: 'dsh-imaging-plugin',
          locale: NS,
          inject: () => ({ call }),
        }, ImagingConfigPage))
      },
    }
  },
})
