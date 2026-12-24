/** Host tools for image generation and editing through pluggable image-provider adapters. */

import { spawn } from 'node:child_process'
import { randomBytes, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, realpathSync } from 'node:fs'
import { appendFile, readFile, realpath, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'

export const inject = ['tools']

export const DEFAULT_BASE_URL = 'https://eu-central-1.maas.qwencloudapi.com/compatible-mode'
export const DEFAULT_MODEL = 'qwen-image-3.0'
export const DEFAULT_API_KEY_ENV = 'QWENCLOUD_IMAGE_API_KEY'
export const DEFAULT_PROVIDER = 'qwencloud'
export const OPENAI_DEFAULT_BASE_URL = 'https://api.openai.com/v1'
export const OPENAI_DEFAULT_MODEL = 'gpt-image-1'
export const SUPPORTED_MODELS = Object.freeze([
  { id: 'qwen-image-3.0', label: 'Qwen Image 3.0', note: 'Standard model; lower cost.' },
  { id: 'qwen-image-3.0-pro', label: 'Qwen Image 3.0 Pro', note: 'Higher quality; higher cost.' },
])

const OPENAI_MODEL_SUGGESTIONS = Object.freeze([
  { id: 'gpt-image-1', label: 'gpt-image-1', note: 'OpenAI Images model.' },
  { id: 'gpt-image-1-mini', label: 'gpt-image-1-mini', note: 'Lower-cost OpenAI Images model.' },
  { id: 'dall-e-3', label: 'dall-e-3', note: 'OpenAI text-to-image model; check edit support.' },
  { id: 'dall-e-2', label: 'dall-e-2', note: 'Older OpenAI Images model.' },
])

/** Provider adapters. Add a provider here and implement its request branch below. */
export const PROVIDERS = Object.freeze({
  qwencloud: Object.freeze({
    id: 'qwencloud',
    label: 'QwenCloud',
    displayName: 'QwenCloud Qwen Image 3.0',
    defaultBaseURL: DEFAULT_BASE_URL,
    defaultModel: DEFAULT_MODEL,
    defaultApiKeyEnv: DEFAULT_API_KEY_ENV,
    allowCustomModel: false,
    modelOptions: SUPPORTED_MODELS,
    capabilities: Object.freeze({
      edit: true,
      maxImages: 6,
      maxReferenceImages: 3,
      negativePrompt: true,
      promptExtend: true,
      promptExtendMode: true,
      enableThinking: true,
      seed: true,
      watermark: true,
      editingUrls: true,
      referenceMediaTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp', 'image/tiff'],
    }),
  }),
  openai: Object.freeze({
    id: 'openai',
    label: 'OpenAI',
    displayName: 'OpenAI Images',
    defaultBaseURL: OPENAI_DEFAULT_BASE_URL,
    defaultModel: OPENAI_DEFAULT_MODEL,
    defaultApiKeyEnv: 'OPENAI_API_KEY',
    allowCustomModel: true,
    modelOptions: OPENAI_MODEL_SUGGESTIONS,
    capabilities: Object.freeze({
      edit: true,
      maxImages: 6,
      maxReferenceImages: 3,
      negativePrompt: false,
      promptExtend: false,
      promptExtendMode: false,
      enableThinking: false,
      seed: false,
      watermark: false,
      editingUrls: false,
      referenceMediaTypes: ['image/png', 'image/jpeg', 'image/webp'],
    }),
  }),
})

const DEFAULT_TIMEOUT_MS = 600_000
const MIN_TIMEOUT_MS = 1_000
const MAX_TIMEOUT_MS = 3_600_000
const DEFAULT_RATE_LIMIT_RETRIES = 2
const MAX_RATE_LIMIT_RETRIES = 5
const MAX_RETRY_DELAY_MS = 30_000
const MAX_IMAGES = 6
const MAX_IMAGE_BYTES = 50 * 1024 * 1024
const MAX_REFERENCE_IMAGES = 3
const MAX_REFERENCE_IMAGE_BYTES = 10 * 1024 * 1024
const HISTORY_DEFAULT_LIMIT = 10
const HISTORY_MAX_LIMIT = 50
const HISTORY_MAX_OFFSET = 1_000_000
const HISTORY_QUERY_MAX_LENGTH = 200
const MANIFEST_FILE_NAME = 'manifest.jsonl'
const SIZE_RE = /^(\d{2,5})[x*](\d{2,5})$/
const MIN_IMAGE_PIXELS = 512 * 512
const MAX_IMAGE_PIXELS = 2048 * 2048
const MAX_ASPECT_RATIO = 8
const API_KEY_ENV_RE = /^[A-Za-z_][A-Za-z0-9_]*$/
const MIME_EXT = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/bmp': '.bmp',
  'image/tiff': '.tiff',
}

const SIZE_DESCRIPTION =
  'Output size as WIDTHxHEIGHT (x or * separator), for example 1024x1024, or auto. '
  + 'Total area must be from 262144 to 4194304 pixels with an aspect ratio from 1:8 to 8:1. '
  + 'Defaults to 1024x1024. This is a broad plugin-side check; the selected provider or model may accept a narrower set.'

const REFERENCE_FORMAT_LABELS = {
  'image/png': 'PNG',
  'image/jpeg': 'JPEG',
  'image/webp': 'WEBP',
  'image/gif': 'GIF',
  'image/bmp': 'BMP',
  'image/tiff': 'TIFF',
}

function dshHome() {
  return process.env.DSH_HOME || join(homedir(), '.dsh')
}

function manifestFile() {
  return join(dshHome(), 'imaging', MANIFEST_FILE_NAME)
}

function normalizeBaseURL(value) {
  const baseURL = String(value ?? DEFAULT_BASE_URL).trim() || DEFAULT_BASE_URL
  let parsed
  try {
    parsed = new URL(baseURL)
  } catch {
    throw new Error('baseURL must be an absolute http(s) URL')
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('baseURL must use http or https')
  }
  if (parsed.username || parsed.password) {
    throw new Error('baseURL must not contain credentials')
  }
  return baseURL.replace(/\/+$/, '')
}

/** Build the QwenCloud image-generation URL from a compatible-mode base URL. */
export function apiEndpoint(baseURL = DEFAULT_BASE_URL) {
  const root = String(baseURL ?? DEFAULT_BASE_URL).trim().replace(/\/+$/, '')
  if (root.endsWith('/v1/images/generations')) return root
  if (root.endsWith('/images/generations')) {
    return root.replace(/\/images\/generations$/, '/v1/images/generations')
  }
  if (root.endsWith('/v1')) return `${root}/images/generations`
  return `${root}/v1/images/generations`
}

/** Resolve one image-provider adapter by its stable id. */
export function providerById(value = DEFAULT_PROVIDER) {
  const id = value === undefined || value === null || String(value).trim() === ''
    ? DEFAULT_PROVIDER
    : String(value).trim().toLowerCase()
  const provider = PROVIDERS[id]
  if (!provider) throw new Error(`provider must be one of: ${Object.keys(PROVIDERS).join(', ')}`)
  return provider
}

/** JSON-safe provider metadata for the settings form and status tools. */
export function providerMetadata() {
  return Object.values(PROVIDERS).map(provider => ({
    id: provider.id,
    label: provider.label,
    displayName: provider.displayName,
    defaultBaseURL: provider.defaultBaseURL,
    defaultModel: provider.defaultModel,
    defaultApiKeyEnv: provider.defaultApiKeyEnv,
    allowCustomModel: provider.allowCustomModel,
    modelOptions: provider.modelOptions.map(option => ({ ...option })),
    capabilities: { ...provider.capabilities },
  }))
}

function referenceFormatLabels(provider) {
  return provider.capabilities.referenceMediaTypes
    .map(type => REFERENCE_FORMAT_LABELS[type] ?? type)
    .join(', ')
}

function openAiBase(baseURL = OPENAI_DEFAULT_BASE_URL) {
  let root = String(baseURL ?? OPENAI_DEFAULT_BASE_URL).trim().replace(/\/+$/, '')
  root = root.replace(/\/images\/(?:generations|edits)$/, '')
  if (root.endsWith('/v1')) return root
  return `${root}/v1`
}

/** Resolve the generate and edit endpoints for a normalized configuration. */
export function endpointsFor(config = {}) {
  const provider = providerById(config.provider)
  const rawBaseURL = config.baseURL === undefined || config.baseURL === null || String(config.baseURL).trim() === ''
    ? provider.defaultBaseURL
    : config.baseURL
  const baseURL = normalizeBaseURL(rawBaseURL)
  if (provider.id === 'openai') {
    const base = openAiBase(baseURL)
    return {
      generate: `${base}/images/generations`,
      edit: `${base}/images/edits`,
    }
  }
  const endpoint = apiEndpoint(baseURL)
  return { generate: endpoint, edit: endpoint }
}

/** Validate and normalize the requested image size. */
export function normalizeSize(raw) {
  const value = String(raw ?? '').trim().toLowerCase()
  if (value === '') return '1024x1024'
  if (value === 'auto') return 'auto'
  const match = SIZE_RE.exec(value)
  if (!match) {
    throw new Error('size must be WIDTHxHEIGHT, for example 1024x1024, 1024*1024, or auto')
  }
  const width = Number(match[1])
  const height = Number(match[2])
  const pixels = width * height
  const aspect = Math.max(width, height) / Math.min(width, height)
  if (pixels < MIN_IMAGE_PIXELS || pixels > MAX_IMAGE_PIXELS || aspect > MAX_ASPECT_RATIO) {
    throw new Error(
      'size must have a total area from 262144 to 4194304 pixels and an aspect ratio between 1:8 and 8:1',
    )
  }
  return `${width}x${height}`
}

/** Fill defaults and reject invalid plugin configuration before tools run. */
export function normalizeConfig(raw = {}) {
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const provider = providerById(input.provider)
  const baseURL = normalizeBaseURL(
    input.baseURL === undefined || input.baseURL === null || String(input.baseURL).trim() === ''
      ? provider.defaultBaseURL
      : input.baseURL,
  )
  const model = input.model === undefined || input.model === null || String(input.model).trim() === ''
    ? provider.defaultModel
    : String(input.model).trim()
  if (!model) throw new Error('model must be a non-empty string')
  if (!provider.allowCustomModel && !provider.modelOptions.some(entry => entry.id === model)) {
    throw new Error(`model must be one of: ${provider.modelOptions.map(entry => entry.id).join(', ')}`)
  }
  const apiKeyEnv = input.apiKeyEnv === undefined || input.apiKeyEnv === null || String(input.apiKeyEnv).trim() === ''
    ? provider.defaultApiKeyEnv
    : String(input.apiKeyEnv).trim()
  if (!API_KEY_ENV_RE.test(apiKeyEnv)) {
    throw new Error('apiKeyEnv must be a valid environment-variable name such as QWENCLOUD_IMAGE_API_KEY')
  }
  let timeoutMs = DEFAULT_TIMEOUT_MS
  if (input.timeoutMs !== undefined && input.timeoutMs !== null) {
    timeoutMs = Number(input.timeoutMs)
    if (!Number.isInteger(timeoutMs) || timeoutMs < MIN_TIMEOUT_MS || timeoutMs > MAX_TIMEOUT_MS) {
      throw new Error(`timeoutMs must be an integer between ${MIN_TIMEOUT_MS} and ${MAX_TIMEOUT_MS}`)
    }
  }
  let rateLimitRetries = DEFAULT_RATE_LIMIT_RETRIES
  if (input.rateLimitRetries !== undefined && input.rateLimitRetries !== null) {
    rateLimitRetries = Number(input.rateLimitRetries)
    if (!Number.isInteger(rateLimitRetries) || rateLimitRetries < 0 || rateLimitRetries > MAX_RATE_LIMIT_RETRIES) {
      throw new Error(`rateLimitRetries must be an integer between 0 and ${MAX_RATE_LIMIT_RETRIES}`)
    }
  }
  const outputDir = input.outputDir === undefined || input.outputDir === null || String(input.outputDir).trim() === ''
    ? join(dshHome(), 'imaging')
    : resolve(String(input.outputDir).trim())
  return Object.freeze({
    provider: provider.id,
    baseURL,
    model,
    apiKeyEnv,
    timeoutMs,
    rateLimitRetries,
    outputDir,
  })
}

function boundedInteger(value, fallback, minimum, maximum, name) {
  if (value === undefined || value === null) return fallback
  if (typeof value !== 'number' || !Number.isInteger(value) || value < minimum || value > maximum) {
    throw new Error(`${name} must be an integer between ${minimum} and ${maximum}`)
  }
  return value
}

function optionalBoolean(value, name) {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'boolean') throw new Error(`${name} must be a boolean`)
  return value
}

/** Translate model arguments into the JSON body accepted by the active provider. */
export function buildImageRequest(args = {}, config = {}, options = {}) {
  if (args === null || typeof args !== 'object' || Array.isArray(args)) {
    throw new Error('arguments must be an object')
  }
  if (typeof args.prompt !== 'string' || args.prompt.trim() === '') {
    throw new Error('prompt must be a non-empty string')
  }
  const provider = providerById(config.provider)
  const capabilities = provider.capabilities
  const model = String(args.model ?? config.model ?? provider.defaultModel).trim()
  if (!model) throw new Error('model must be a non-empty string')
  if (!provider.allowCustomModel && !provider.modelOptions.some(entry => entry.id === model)) {
    throw new Error(`model must be one of: ${provider.modelOptions.map(entry => entry.id).join(', ')}`)
  }

  const body = {
    model,
    prompt: args.prompt.trim(),
    size: normalizeSize(args.size),
    n: boundedInteger(args.n, 1, 1, capabilities.maxImages, 'n'),
  }

  if (provider.id === 'qwencloud') {
    body.response_format = 'b64_json'

    if (args.negative !== undefined && args.negative !== null) {
      if (typeof args.negative !== 'string') throw new Error('negative must be a string')
      if (args.negative.trim() !== '') body.negative_prompt = args.negative.trim()
    }

    const promptExtend = optionalBoolean(args.promptExtend, 'promptExtend')
    if (promptExtend !== undefined) body.prompt_extend = promptExtend

    const allowPromptControls = options?.allowPromptControls !== false
    if (args.promptExtendMode !== undefined && args.promptExtendMode !== null) {
      if (!allowPromptControls) {
        throw new Error('promptExtendMode is only supported for text-to-image generation')
      }
      if (args.promptExtendMode !== 'direct' && args.promptExtendMode !== 'agent') {
        throw new Error('promptExtendMode must be direct or agent')
      }
      body.prompt_extend_mode = args.promptExtendMode
    }
    const enableThinking = optionalBoolean(args.enableThinking, 'enableThinking')
    if (enableThinking !== undefined) {
      if (!allowPromptControls) {
        throw new Error('enableThinking is only supported for text-to-image generation')
      }
      body.enable_thinking = enableThinking
    }

    if (args.seed !== undefined && args.seed !== null) {
      body.seed = boundedInteger(args.seed, 0, 0, 2_147_483_647, 'seed')
    }

    const watermark = optionalBoolean(args.watermark, 'watermark')
    if (watermark !== undefined) body.watermark = watermark
  } else {
    const unsupported = []
    if (!capabilities.negativePrompt && args.negative !== undefined && args.negative !== null) unsupported.push('negative')
    if (!capabilities.promptExtend && args.promptExtend !== undefined && args.promptExtend !== null) unsupported.push('promptExtend')
    if (!capabilities.promptExtendMode && args.promptExtendMode !== undefined && args.promptExtendMode !== null) unsupported.push('promptExtendMode')
    if (!capabilities.enableThinking && args.enableThinking !== undefined && args.enableThinking !== null) unsupported.push('enableThinking')
    if (!capabilities.seed && args.seed !== undefined && args.seed !== null) unsupported.push('seed')
    if (!capabilities.watermark && args.watermark !== undefined && args.watermark !== null) unsupported.push('watermark')
    if (unsupported.length > 0) {
      throw new Error(`Provider "${provider.id}" does not support these arguments: ${unsupported.join(', ')}`)
    }
  }

  return body
}

/** Translate edit arguments into provider-neutral fields; QwenCloud additionally uses raw image values. */
export function buildEditRequest(args = {}, config = {}) {
  if (args === null || typeof args !== 'object' || Array.isArray(args)) {
    throw new Error('arguments must be an object')
  }
  const provider = providerById(config.provider)
  const maxReferenceImages = provider.capabilities.maxReferenceImages
  if (!Array.isArray(args.images) || args.images.length < 1 || args.images.length > maxReferenceImages) {
    throw new Error(`images must be an array of 1 to ${maxReferenceImages} local paths or http(s) URLs`)
  }
  const images = args.images.map(value => {
    if (typeof value !== 'string' || value.trim() === '') {
      throw new Error('each entry in images must be a non-empty path or URL string')
    }
    return value.trim()
  })
  const body = buildImageRequest(args, config, { allowPromptControls: false })
  if (provider.id === 'qwencloud') body.image = images.length === 1 ? images[0] : images
  return body
}

function regionOf(baseURL = DEFAULT_BASE_URL) {
  const match = /^https?:\/\/([^.]+)\.maas\.qwencloudapi\.com(?::\d+)?(?:\/|$)/i.exec(String(baseURL))
  return match ? match[1] : 'custom'
}

function safeStem(value) {
  const ascii = String(value ?? 'image')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
  const stem = ascii
    .replace(/[^A-Za-z0-9_-]+/g, '_')
    .replace(/^[_-]+|[_-]+$/g, '')
    .slice(0, 40)
  return stem || 'image'
}

function filenameStamp(date = new Date()) {
  return date.toISOString().replace(/[-:T]/g, '').slice(0, 14)
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`
  return `${Math.max(1, Math.round(bytes / 1024))} KiB`
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

/** Resolve an API key at call time through DSH credentials, or the environment when the service is absent. */
export async function resolveApiKey(ctx, apiKeyEnv = DEFAULT_API_KEY_ENV) {
  const credentials = typeof ctx?.get === 'function' ? ctx.get('credentials') : undefined
  if (credentials && typeof credentials.resolve === 'function') {
    const hit = await credentials.resolve(apiKeyEnv)
    const value = typeof hit === 'string'
      ? hit
      : hit && typeof hit === 'object'
        ? (hit.value ?? hit.key)
        : ''
    if (typeof value === 'string' && value.trim() !== '') {
      return {
        key: value.trim(),
        source: hit && typeof hit === 'object' && hit.source ? String(hit.source) : 'credential store',
      }
    }
    return { key: '', source: '' }
  }
  const value = process.env[apiKeyEnv]
  if (typeof value === 'string' && value.trim() !== '') {
    return { key: value.trim(), source: `environment ${apiKeyEnv}` }
  }
  return { key: '', source: '' }
}

function normalizeApiKeyValue(value) {
  if (typeof value !== 'string') throw new Error('API key must be a non-empty string')
  const key = value.trim()
  if (key === '') throw new Error('API key must be a non-empty string')
  if (/[\u0000-\u001f\u007f]/.test(key)) throw new Error('API key contains invalid control characters')
  return key
}

function argumentsFrom(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function optionalService(ctx, name) {
  try {
    return typeof ctx?.get === 'function' ? ctx.get(name) : undefined
  } catch {
    return undefined
  }
}

function attachmentService(ctx) {
  return optionalService(ctx, 'attachments')
}

function workspaceDirectory(ctx, exec) {
  const session = exec?.agent?.session
  if (!session) return undefined
  const service = optionalService(ctx, 'workingDirectory')
  if (service && typeof service.get === 'function') {
    try {
      const directory = service.get(session)
      if (typeof directory === 'string' && directory.trim() !== '') return resolve(directory)
    } catch {
      // Fall back to the session cwd below.
    }
  }
  if (typeof session.cwd === 'string' && session.cwd.trim() !== '') return resolve(session.cwd)
  return undefined
}

function comparablePath(value) {
  return process.platform === 'win32' ? value.toLowerCase() : value
}

function isWithinDirectory(root, candidate) {
  const rel = relative(comparablePath(resolve(root)), comparablePath(resolve(candidate)))
  return rel === '' || (!isAbsolute(rel) && rel !== '..' && !rel.startsWith(`..${sep}`))
}

function allowedReferenceRoots(ctx, config, exec) {
  const roots = [
    resolve(config.outputDir),
    join(dshHome(), 'imaging'),
    join(dshHome(), 'attachments'),
  ]
  const workspace = workspaceDirectory(ctx, exec)
  if (workspace) roots.push(workspace)
  return [...new Set(roots)]
}

function canonicalRoots(roots) {
  const found = []
  for (const root of roots) {
    try {
      if (existsSync(root)) found.push(realpathSync(root))
    } catch {
      // A root that cannot be resolved cannot authorize a reference image.
    }
  }
  return found
}

/** Identify input formats accepted by the QwenCloud editing endpoint. */
export function sniffReferenceImageType(buffer) {
  if (
    buffer.length >= 8
    && buffer[0] === 0x89
    && buffer[1] === 0x50
    && buffer[2] === 0x4e
    && buffer[3] === 0x47
    && buffer[4] === 0x0d
    && buffer[5] === 0x0a
    && buffer[6] === 0x1a
    && buffer[7] === 0x0a
  ) return 'image/png'
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg'
  }
  if (
    buffer.length >= 12
    && buffer.toString('latin1', 0, 4) === 'RIFF'
    && buffer.toString('latin1', 8, 12) === 'WEBP'
  ) return 'image/webp'
  if (buffer.length >= 6 && /^GIF8[79]a$/.test(buffer.toString('latin1', 0, 6))) {
    return 'image/gif'
  }
  if (buffer.length >= 2 && buffer[0] === 0x42 && buffer[1] === 0x4d) return 'image/bmp'
  if (
    buffer.length >= 4
    && ((buffer[0] === 0x49 && buffer[1] === 0x49 && buffer[2] === 0x2a && buffer[3] === 0x00)
      || (buffer[0] === 0x4d && buffer[1] === 0x4d && buffer[2] === 0x00 && buffer[3] === 0x2a))
  ) return 'image/tiff'
  return ''
}

/** Validate and read 1-3 local images or http(s) URLs for the editing endpoint. */
export async function resolveReferenceImages(ctx, config, exec, images, options = {}) {
  const provider = providerById(config.provider)
  const maxReferenceImages = provider.capabilities.maxReferenceImages
  if (!Array.isArray(images) || images.length < 1 || images.length > maxReferenceImages) {
    throw new Error(`images must be an array of 1 to ${maxReferenceImages} local paths or http(s) URLs`)
  }
  const roots = allowedReferenceRoots(ctx, config, exec)
  const resolvedRoots = canonicalRoots(roots)
  const workspace = workspaceDirectory(ctx, exec)
  const trustedFiles = new Set()
  for (const file of Array.isArray(options.extraAllowedFiles) ? options.extraAllowedFiles : []) {
    if (typeof file !== 'string' || !isAbsolute(file)) continue
    try {
      const canonicalFile = await realpath(file)
      if ((await stat(canonicalFile)).isFile()) trustedFiles.add(comparablePath(canonicalFile))
    } catch {
      // A missing trusted record source simply fails as a missing reference image later.
    }
  }
  const values = []
  const sources = []
  const files = []

  for (const raw of images) {
    if (typeof raw !== 'string' || raw.trim() === '') {
      throw new Error('each entry in images must be a non-empty path or URL string')
    }
    const entry = raw.trim()

    if (/^https?:\/\//i.test(entry)) {
      let url
      try {
        url = new URL(entry)
      } catch {
        throw new Error(`Invalid reference image URL: ${entry}`)
      }
      if (url.username || url.password) {
        throw new Error('Reference image URL must not contain credentials')
      }
      values.push(url.href)
      sources.push(url.href)
      files.push({ url: url.href })
      continue
    }

    if (!/^[A-Za-z]:[\\/]/.test(entry) && /^[A-Za-z][A-Za-z0-9+.-]*:/.test(entry)) {
      throw new Error(`Unsupported reference image URL scheme: ${entry}`)
    }
    if (!isAbsolute(entry) && !workspace) {
      throw new Error(
        `Relative reference image path "${entry}" needs an active session working directory; use an absolute path instead`,
      )
    }

    const candidate = isAbsolute(entry) ? resolve(entry) : resolve(workspace, entry)
    const lexicalAllowed = roots.some(root => isWithinDirectory(root, candidate))
      || trustedFiles.has(comparablePath(candidate))
    if (!lexicalAllowed) {
      throw new Error(
        `Local reference image is outside the allowed image directories (${roots.join(', ')}): ${entry}`,
      )
    }

    let canonical
    try {
      canonical = await realpath(candidate)
    } catch {
      throw new Error(`Reference image file not found: ${entry}`)
    }
    const canonicalAllowed = resolvedRoots.some(root => isWithinDirectory(root, canonical))
      || trustedFiles.has(comparablePath(canonical))
    if (!canonicalAllowed) {
      throw new Error(`Reference image resolves outside the allowed image directories: ${entry}`)
    }
    const info = await stat(canonical)
    if (!info.isFile()) throw new Error(`Reference image is not a regular file: ${entry}`)
    if (info.size === 0) throw new Error(`Reference image is empty: ${entry}`)
    if (info.size > MAX_REFERENCE_IMAGE_BYTES) {
      throw new Error(`Reference image exceeds the 10 MiB limit: ${entry}`)
    }
    const buffer = await readFile(canonical)
    if (buffer.byteLength > MAX_REFERENCE_IMAGE_BYTES) {
      throw new Error(`Reference image exceeds the 10 MiB limit: ${entry}`)
    }
    const mediaType = sniffReferenceImageType(buffer)
    if (!mediaType || !provider.capabilities.referenceMediaTypes.includes(mediaType)) {
      throw new Error(
        `Unsupported reference image format for ${entry}; ${provider.displayName} accepts ${referenceFormatLabels(provider)}`,
      )
    }
    values.push(`data:${mediaType};base64,${buffer.toString('base64')}`)
    sources.push(canonical)
    files.push({ buffer, mediaType })
  }

  return { values, sources, files }
}

function responseError(response, text, label = 'QwenCloud') {
  const requestId = response.headers.get('x-request-id')
  let detail = ''
  try {
    const parsed = JSON.parse(text)
    const error = parsed?.error
    if (error && typeof error === 'object') {
      const code = error.code || error.type
      const message = error.message || error.detail
      detail = [code, message].filter(Boolean).join(': ')
    } else if (typeof parsed?.message === 'string') {
      detail = parsed.message
    }
  } catch {
    // A non-JSON error body is still useful, bounded, diagnostic text.
  }
  if (!detail) detail = String(text || response.statusText || '').replace(/\s+/g, ' ').trim()
  detail = detail.slice(0, 800)
  const suffix = requestId ? ` (request ID: ${requestId})` : ''
  return new Error(`${label} image request failed (HTTP ${response.status})${detail ? `: ${detail}` : ''}${suffix}`)
}

/** Identify an image format from its leading bytes, never from an untrusted extension alone. */
export function sniffMediaType(buffer, fallback = 'image/png') {
  if (
    buffer.length >= 8
    && buffer[0] === 0x89
    && buffer[1] === 0x50
    && buffer[2] === 0x4e
    && buffer[3] === 0x47
    && buffer[4] === 0x0d
    && buffer[5] === 0x0a
    && buffer[6] === 0x1a
    && buffer[7] === 0x0a
  ) return 'image/png'
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg'
  }
  if (
    buffer.length >= 12
    && buffer.toString('latin1', 0, 4) === 'RIFF'
    && buffer.toString('latin1', 8, 12) === 'WEBP'
  ) return 'image/webp'
  if (buffer.length >= 6 && /^GIF8[79]a$/.test(buffer.toString('latin1', 0, 6))) {
    return 'image/gif'
  }
  return Object.hasOwn(MIME_EXT, fallback) ? fallback : 'image/png'
}

/** Decode the base64 or URL image entries returned by an image provider. */
export async function decodeImages(parsed, signal, label = 'QwenCloud') {
  if (parsed?.error) {
    const error = parsed.error
    const message = typeof error === 'string'
      ? error
      : error.message || JSON.stringify(error)
    throw new Error(`${label} image error: ${message}`)
  }
  const items = Array.isArray(parsed?.data) ? parsed.data : []
  if (items.length === 0) throw new Error(`${label} returned no image data`)

  const images = []
  for (const item of items) {
    let buffer
    let mediaType = 'image/png'

    if (typeof item?.b64_json === 'string' && item.b64_json.length > 0) {
      const raw = item.b64_json.includes(',')
        ? item.b64_json.slice(item.b64_json.indexOf(',') + 1)
        : item.b64_json
      buffer = Buffer.from(raw, 'base64')
    } else if (typeof item?.url === 'string' && /^https?:\/\//i.test(item.url)) {
      const response = await fetch(item.url, { signal })
      if (!response.ok) throw new Error(`${label} image download failed: HTTP ${response.status}`)
      const declared = Number(response.headers.get('content-length'))
      if (Number.isFinite(declared) && declared > MAX_IMAGE_BYTES) {
        throw new Error(`${label} image download exceeds the 50 MiB limit`)
      }
      buffer = Buffer.from(await response.arrayBuffer())
      mediaType = (response.headers.get('content-type') || 'image/png').split(';')[0].trim().toLowerCase()
    } else {
      continue
    }

    if (!buffer || buffer.length === 0) continue
    if (buffer.length > MAX_IMAGE_BYTES) throw new Error('Generated image exceeds the 50 MiB limit')
    images.push({ buffer, mediaType: sniffMediaType(buffer, mediaType) })
  }

  if (images.length === 0) throw new Error(`${label} response contained no usable image`)
  return images
}

function abortReason(signal) {
  if (signal?.reason instanceof Error) return signal.reason
  const error = new Error('Operation aborted')
  error.name = 'AbortError'
  return error
}

async function runWithTimeout(callerSignal, timeoutMs, operation) {
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  const forwardAbort = () => controller.abort(callerSignal.reason)
  if (callerSignal?.aborted) forwardAbort()
  else callerSignal?.addEventListener('abort', forwardAbort, { once: true })

  try {
    return await operation(controller.signal)
  } catch (error) {
    if (timedOut) throw new Error(`Image request timed out after ${timeoutMs} ms`)
    if (callerSignal?.aborted) throw abortReason(callerSignal)
    throw error
  } finally {
    clearTimeout(timer)
    callerSignal?.removeEventListener('abort', forwardAbort)
  }
}

function retryAfterDelayMs(header) {
  if (!header) return undefined
  const seconds = Number(header)
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000
  const date = Date.parse(header)
  if (!Number.isNaN(date)) return Math.max(0, date - Date.now())
  return undefined
}

function waitForRetry(ms, signal) {
  return new Promise((resolvePromise, reject) => {
    if (signal?.aborted) {
      reject(abortReason(signal))
      return
    }
    const onAbort = () => {
      clearTimeout(timer)
      reject(abortReason(signal))
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolvePromise()
    }, ms)
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

async function requestImages(config, provider, key, endpoint, signal, initFactory) {
  for (let attempt = 0; ; attempt += 1) {
    let response
    try {
      response = await fetch(endpoint, {
        ...initFactory(),
        signal,
      })
    } catch (error) {
      if (signal.aborted) throw error
      throw new Error(`Could not reach ${provider.label}: ${errorMessage(error)}`, { cause: error })
    }

    const text = await response.text()
    if (response.status === 429 && attempt < config.rateLimitRetries) {
      const requested = retryAfterDelayMs(response.headers.get('retry-after'))
      const delay = Math.min(requested ?? Math.min(1000 * (2 ** attempt), 8000), MAX_RETRY_DELAY_MS)
      await waitForRetry(delay, signal)
      continue
    }
    if (!response.ok) {
      const error = responseError(response, text, provider.label)
      if (response.status === 429) {
        error.message += ` (rate limit still active after ${attempt} retr${attempt === 1 ? 'y' : 'ies'})`
      }
      if (response.status === 401) {
        error.message += ` Check that ${config.apiKeyEnv} contains a valid ${provider.label} API key for the configured provider and region.`
      }
      if (response.status >= 500) {
        error.message += ' The plugin did not retry automatically because the request may already have been accepted.'
      }
      throw error
    }

    let parsed
    try {
      parsed = JSON.parse(text)
    } catch {
      throw new Error(`${provider.label} returned non-JSON: ${text.slice(0, 300)}`)
    }
    const images = await decodeImages(parsed, signal, provider.label)
    return { parsed, images, endpoint }
  }
}

async function callImageApi(config, key, body, signal) {
  const provider = providerById(config.provider)
  const endpoint = endpointsFor(config).generate
  return requestImages(config, provider, key, endpoint, signal, () => ({
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key.key}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
  }))
}

async function callOpenAiEditApi(config, key, fields, files, signal) {
  const provider = providerById('openai')
  const endpoint = endpointsFor(config).edit
  return requestImages(config, provider, key, endpoint, signal, () => {
    const form = new FormData()
    form.append('model', fields.model)
    form.append('prompt', fields.prompt)
    form.append('n', String(fields.n))
    if (fields.size) form.append('size', fields.size)
    files.forEach((file, index) => {
      const blob = new Blob([file.buffer], { type: file.mediaType })
      const suffix = index > 0 ? `_${index + 1}` : ''
      const extension = MIME_EXT[file.mediaType] || '.png'
      form.append(files.length === 1 ? 'image' : 'image[]', blob, `image${suffix}${extension}`)
    })
    return {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key.key}`,
        Accept: 'application/json',
      },
      body: form,
    }
  })
}

async function loadHistory() {
  const file = manifestFile()
  let text
  try {
    text = await readFile(file, 'utf8')
  } catch (error) {
    if (error && typeof error === 'object' && error.code === 'ENOENT') {
      return { file, total: 0, skippedLines: 0, entries: [] }
    }
    throw error
  }

  const entries = []
  let skippedLines = 0
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue
    try {
      const entry = JSON.parse(line)
      if (entry && typeof entry === 'object' && !Array.isArray(entry)) entries.push(entry)
      else skippedLines += 1
    } catch {
      skippedLines += 1
    }
  }
  return { file, total: entries.length, skippedLines, entries }
}

function annotateHistoryEntry(entry) {
  if (Array.isArray(entry.images)) {
    for (const image of entry.images) {
      if (image && typeof image.path === 'string') image.exists = existsSync(image.path)
    }
  }
  if (entry.kind === 'edit' && Array.isArray(entry.sourceImages)) {
    entry.sourceImagesExist = entry.sourceImages.every(source =>
      typeof source === 'string' && (/^https?:\/\//i.test(source) || existsSync(source)))
  }
  return entry
}

async function historyStorageUsage(entries) {
  const imagePaths = new Set()
  for (const entry of entries) {
    for (const image of Array.isArray(entry.images) ? entry.images : []) {
      if (typeof image?.path === 'string' && image.path.trim() !== '') imagePaths.add(image.path)
    }
  }
  let imagesBytes = 0
  let imageCount = 0
  for (const filePath of imagePaths) {
    try {
      const info = await stat(filePath)
      if (info.isFile()) {
        imagesBytes += info.size
        imageCount += 1
      }
    } catch {
      // Missing files do not contribute to the storage counter.
    }
  }
  return { imageCount, imagesBytes }
}

function historyEntryProvider(entry) {
  return typeof entry.provider === 'string' && entry.provider.trim() !== ''
    ? entry.provider
    : DEFAULT_PROVIDER
}

/** Fold case and Latin diacritics so "swieta" matches "święta" in prompt search. */
export function normalizeSearchText(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ł/g, 'l')
    .replace(/\s+/g, ' ')
    .trim()
}

function normalizeHistoryQuery(query) {
  if (query === undefined || query === null) return ''
  if (typeof query !== 'string') throw new Error('query must be a string')
  const trimmed = query.trim()
  if (trimmed.length > HISTORY_QUERY_MAX_LENGTH) {
    throw new Error(`query must be at most ${HISTORY_QUERY_MAX_LENGTH} characters`)
  }
  return trimmed
}

/** Read a newest-first page of the local manifest, without calling an image provider. */
export async function readHistory(limit = HISTORY_DEFAULT_LIMIT, offset = 0, options = {}) {
  const data = await loadHistory()
  const safeLimit = Number.isInteger(limit) && limit > 0 ? Math.min(limit, HISTORY_MAX_LIMIT) : HISTORY_DEFAULT_LIMIT
  const safeOffset = Number.isInteger(offset) && offset >= 0 ? Math.min(offset, HISTORY_MAX_OFFSET) : 0
  const includeHidden = options?.includeHidden === true
  const query = normalizeHistoryQuery(options?.query)
  const queryTokens = normalizeSearchText(query).split(' ').filter(Boolean)
  const requestedKind = options?.kind
  const kind = requestedKind === undefined || requestedKind === null || requestedKind === '' || requestedKind === 'all'
    ? ''
    : requestedKind
  if (kind !== '' && kind !== 'generate' && kind !== 'edit') {
    throw new Error('kind must be generate, edit, or all')
  }
  const requestedProvider = options?.provider
  const provider = requestedProvider === undefined || requestedProvider === null || requestedProvider === '' || requestedProvider === 'all'
    ? ''
    : String(requestedProvider)
  if (provider !== '' && !Object.hasOwn(PROVIDERS, provider)) {
    throw new Error(`provider must be one of: ${Object.keys(PROVIDERS).join(', ')} or all`)
  }
  const matchedEntries = data.entries.filter(entry => {
    if (kind !== '' && entry.kind !== kind) return false
    if (provider !== '' && historyEntryProvider(entry) !== provider) return false
    if (queryTokens.length > 0) {
      const prompt = normalizeSearchText(entry.prompt ?? '')
      if (!queryTokens.every(token => prompt.includes(token))) return false
    }
    return true
  })
  const hiddenCount = matchedEntries.filter(entry => entry.hidden === true).length
  const listedEntries = includeHidden ? matchedEntries : matchedEntries.filter(entry => entry.hidden !== true)
  const newestFirst = [...listedEntries].reverse()
  const entries = newestFirst.slice(safeOffset, safeOffset + safeLimit).map(annotateHistoryEntry)
  const storage = await historyStorageUsage(data.entries)
  const providers = [...new Set(data.entries.map(historyEntryProvider))]
    .map(id => ({ id, label: PROVIDERS[id]?.label ?? id }))
    .sort((left, right) => left.id.localeCompare(right.id))
  return {
    file: data.file,
    total: listedEntries.length,
    returned: entries.length,
    offset: safeOffset,
    limit: safeLimit,
    hasMore: safeOffset + entries.length < listedEntries.length,
    includeHidden,
    hiddenCount,
    manifestTotal: data.entries.length,
    query,
    kind,
    provider,
    providers,
    skippedLines: data.skippedLines,
    storage,
    entries,
  }
}

async function findHistoryEntry(id) {
  if (typeof id !== 'string' || id.trim() === '') return undefined
  const { entries } = await loadHistory()
  return entries.find(entry => entry.id === id)
}

function assertHistoryProvider(entry, config) {
  const entryProvider = typeof entry.provider === 'string' && entry.provider.trim() !== ''
    ? entry.provider
    : DEFAULT_PROVIDER
  if (entryProvider !== config.provider) {
    throw new Error(
      `This history entry was created with provider "${entryProvider}", but the current provider is `
      + `"${config.provider}". Switch the provider in settings to rerun it.`,
    )
  }
}

async function appendHistory(record) {
  const file = manifestFile()
  mkdirSync(dirname(file), { recursive: true })
  await appendFile(file, `${JSON.stringify(record)}\n`, 'utf8')
  return file
}

async function rewriteHistoryRecord(id, transform) {
  const file = manifestFile()
  let text
  try {
    text = await readFile(file, 'utf8')
  } catch (error) {
    if (error && typeof error === 'object' && error.code === 'ENOENT') return false
    throw error
  }
  const kept = []
  let found = false
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue
    let entry
    try {
      entry = JSON.parse(line)
    } catch {
      kept.push(line)
      continue
    }
    if (entry && typeof entry === 'object' && !Array.isArray(entry) && entry.id === id) {
      found = true
      const replacement = transform(entry)
      if (replacement) kept.push(JSON.stringify(replacement))
      continue
    }
    kept.push(line)
  }
  if (!found) return false
  const temp = `${file}.tmp-${randomUUID()}`
  try {
    await writeFile(temp, kept.length > 0 ? `${kept.join('\n')}\n` : '', 'utf8')
    await rename(temp, file)
  } catch (error) {
    await unlink(temp).catch(() => {})
    throw error
  }
  return true
}

async function removeHistoryRecord(id) {
  return rewriteHistoryRecord(id, () => null)
}

async function setHistoryRecordHidden(id, hidden) {
  return rewriteHistoryRecord(id, entry => {
    if (hidden) return { ...entry, hidden: true, hiddenAt: new Date().toISOString() }
    const { hidden: _hidden, hiddenAt: _hiddenAt, ...rest } = entry
    return rest
  })
}

async function removeRecordImageFiles(config, entry) {
  const paths = [...new Set((Array.isArray(entry.images) ? entry.images : [])
    .map(image => image?.path)
    .filter(filePath => typeof filePath === 'string' && filePath.trim() !== ''))]
  const roots = [resolve(config.outputDir), join(dshHome(), 'imaging')]
  const canonical = canonicalRoots(roots)
  const deletedFiles = []
  const failedFiles = []
  const skippedFiles = []
  let freedBytes = 0
  for (const filePath of paths) {
    const candidate = resolve(filePath)
    if (!roots.some(root => isWithinDirectory(root, candidate))) {
      skippedFiles.push({ path: filePath, reason: 'outside the configured outputDir and $DSH_HOME/imaging' })
      continue
    }
    let resolved
    try {
      resolved = await realpath(candidate)
    } catch (error) {
      if (error && typeof error === 'object' && error.code === 'ENOENT') continue
      failedFiles.push({ path: filePath, reason: errorMessage(error) })
      continue
    }
    if (!canonical.some(root => isWithinDirectory(root, resolved))) {
      skippedFiles.push({ path: filePath, reason: 'resolves outside the configured outputDir and $DSH_HOME/imaging' })
      continue
    }
    let info
    try {
      info = await stat(resolved)
    } catch (error) {
      if (error && typeof error === 'object' && error.code === 'ENOENT') continue
      failedFiles.push({ path: filePath, reason: errorMessage(error) })
      continue
    }
    if (!info.isFile()) {
      skippedFiles.push({ path: filePath, reason: 'not a regular file' })
      continue
    }
    try {
      await unlink(resolved)
      deletedFiles.push(filePath)
      freedBytes += info.size
    } catch (error) {
      failedFiles.push({ path: filePath, reason: errorMessage(error) })
    }
  }
  return { deletedFiles, failedFiles, skippedFiles, freedBytes }
}

async function runImaging(ctx, config, body, exec, options = {}) {
  const kind = options.kind === 'edit' ? 'edit' : 'generate'
  const provider = providerById(config.provider)
  const key = await resolveApiKey(ctx, config.apiKeyEnv)
  if (!key.key) {
    throw new Error(
      `No API key found under ${config.apiKeyEnv}. Save that credential in DSH or set apiKeyEnv `
      + `to the name of an existing ${provider.label} credential reference.`,
    )
  }

  if (typeof options.submit !== 'function') throw new Error('No image request handler was provided')
  const result = await runWithTimeout(exec?.signal, config.timeoutMs, signal => options.submit(key, signal))
  const attachments = attachmentService(ctx)
  const canAttach = Boolean(attachments && typeof attachments.saveImage === 'function')
  let directoryError = ''
  try {
    mkdirSync(config.outputDir, { recursive: true })
  } catch (error) {
    directoryError = `Could not prepare image output directory ${config.outputDir}: ${errorMessage(error)}`
  }
  const stamp = filenameStamp()
  const batch = randomBytes(4).toString('hex')
  const stem = safeStem(options.namePrefix)
  const saved = []

  for (let index = 0; index < result.images.length; index += 1) {
    const image = result.images[index]
    const suffix = result.images.length > 1 ? `_${index + 1}` : ''
    const filename = `${stem}_${stamp}_${batch}${suffix}${MIME_EXT[image.mediaType] || '.png'}`
    const filePath = join(config.outputDir, filename)

    let attachment
    let attachmentError = ''
    if (canAttach) {
      try {
        attachment = await attachments.saveImage({
          data: new Uint8Array(image.buffer),
          mediaType: image.mediaType,
          name: filename,
        })
      } catch (error) {
        attachmentError = `Could not create inline attachment for ${filename}: ${errorMessage(error)}`
      }
    }

    let localError = directoryError
    if (!localError) {
      try {
        await writeFile(filePath, image.buffer, { flag: 'wx' })
      } catch (error) {
        localError = `Could not save local copy to ${filePath}: ${errorMessage(error)}`
      }
    }

    saved.push({
      fileName: filename,
      mediaType: image.mediaType,
      bytes: image.buffer.byteLength,
      ...(localError ? { localError } : { path: filePath }),
      ...(attachment
        ? { attachment, width: attachment.width, height: attachment.height }
        : {}),
      ...(attachmentError ? { attachmentError } : {}),
    })
  }

  const retained = saved.filter(image => image.path || image.attachment)
  if (retained.length === 0) {
    const reasons = [...new Set(saved.flatMap(image => [image.localError, image.attachmentError]).filter(Boolean))]
    throw new Error(
      `${provider.label} generated ${saved.length} image(s), but none could be stored locally or attached: ${reasons.join('; ')}`,
    )
  }

  const verb = kind === 'edit' ? 'Edited' : 'Generated'
  const lines = [`${verb} ${saved.length} image${saved.length === 1 ? '' : 's'} with ${body.model} at ${body.size}.`]
  const failed = saved.filter(image => !image.path && !image.attachment)
  if (failed.length > 0) {
    lines.push(`${failed.length} image(s) could not be stored or attached.`)
    for (const image of failed) {
      const reasons = [...new Set([image.localError, image.attachmentError].filter(Boolean))]
      lines.push(`- ${image.fileName}: ${reasons.join('; ') || 'storage unavailable'}`)
    }
  }
  for (const image of retained) {
    if (image.path) lines.push(`- ${image.path} (${formatBytes(image.bytes)})`)
    else lines.push(`- ${image.fileName} (${formatBytes(image.bytes)}; local copy not saved)`)
  }
  const warnings = [
    ...new Set(retained.flatMap(image => [image.localError, image.attachmentError]).filter(Boolean)),
  ]
  if (warnings.length > 0) {
    lines.push(...warnings.map(warning => `Warning: ${warning}`))
  }
  if (!canAttach) {
    lines.push('Inline preview is unavailable because the attachment service is not loaded.')
  } else if (retained.some(image => !image.attachment)) {
    lines.push('Some images have no inline preview because their attachments could not be stored.')
  }

  const usage = result.parsed.usage && typeof result.parsed.usage === 'object' && !Array.isArray(result.parsed.usage)
    ? result.parsed.usage
    : {}
  const historyId = randomUUID()
  let historyError = ''
  try {
    await appendHistory({
      version: 1,
      id: historyId,
      createdAt: new Date().toISOString(),
      kind,
      provider: config.provider,
      providerLabel: provider.displayName,
      model: body.model,
      prompt: body.prompt,
      size: body.size,
      parameters: {
        n: body.n,
        ...(body.negative_prompt !== undefined ? { negativePrompt: body.negative_prompt } : {}),
        ...(body.prompt_extend !== undefined ? { promptExtend: body.prompt_extend } : {}),
        ...(body.prompt_extend_mode !== undefined ? { promptExtendMode: body.prompt_extend_mode } : {}),
        ...(body.enable_thinking !== undefined ? { enableThinking: body.enable_thinking } : {}),
        ...(body.seed !== undefined ? { seed: body.seed } : {}),
        ...(body.watermark !== undefined ? { watermark: body.watermark } : {}),
        ...(options.namePrefix ? { name: options.namePrefix } : {}),
      },
      ...(kind === 'edit' ? { sourceImages: options.sourceImages ?? [] } : {}),
      images: retained.map(image => ({
        fileName: image.fileName,
        ...(image.path ? { path: image.path } : {}),
        mediaType: image.mediaType,
        bytes: image.bytes,
        ...(image.width !== undefined ? { width: image.width, height: image.height } : {}),
        ...(image.attachment ? { attachment: image.attachment } : {}),
      })),
      usage,
      ...(warnings.length > 0 ? { warnings } : {}),
    })
  } catch (error) {
    historyError = `Could not write imaging history to ${manifestFile()}: ${errorMessage(error)}`
    lines.push(`Warning: ${historyError}`)
  }

  return {
    message: lines.join('\n'),
    provider: config.provider,
    providerLabel: provider.displayName,
    kind,
    endpoint: result.endpoint,
    region: regionOf(config.baseURL),
    model: body.model,
    size: body.size,
    keySource: key.source || null,
    images: retained,
    ...(kind === 'edit' ? { sourceImages: options.sourceImages ?? [] } : {}),
    ...(historyError ? { historyError } : { historyId }),
    usage,
  }
}

async function generateImage(ctx, config, args, exec) {
  const body = buildImageRequest(args, config)
  return runImaging(ctx, config, body, exec, {
    kind: 'generate',
    namePrefix: args.name,
    submit: (key, signal) => callImageApi(config, key, body, signal),
  })
}

async function editImage(ctx, config, args, exec, options = {}) {
  const provider = providerById(config.provider)
  if (!provider.capabilities.edit) throw new Error(`${provider.displayName} does not support image editing`)
  const body = buildEditRequest(args, config)
  const resolution = await resolveReferenceImages(ctx, config, exec, args.images, options)
  if (provider.id === 'openai') {
    if (resolution.files.some(file => !file.buffer)) {
      throw new Error(`${provider.displayName} editing requires local image files; download remote images into an allowed directory first`)
    }
    const files = resolution.files.filter(file => file.buffer)
    return runImaging(ctx, config, body, exec, {
      kind: 'edit',
      namePrefix: args.name,
      sourceImages: resolution.sources,
      submit: (key, signal) => callOpenAiEditApi(config, key, body, files, signal),
    })
  }
  body.image = resolution.values.length === 1 ? resolution.values[0] : resolution.values
  return runImaging(ctx, config, body, exec, {
    kind: 'edit',
    namePrefix: args.name,
    sourceImages: resolution.sources,
    submit: (key, signal) => callImageApi(config, key, body, signal),
  })
}

function renderImages(_args, value) {
  const blocks = [{
    type: 'text',
    text: typeof value?.message === 'string' ? value.message : 'Image operation finished.',
  }]
  for (const image of Array.isArray(value?.images) ? value.images : []) {
    if (image?.attachment && typeof image.attachment === 'object') {
      blocks.push({ type: 'image', attachment: image.attachment })
    }
  }
  return blocks
}

function renderJSON(_args, value) {
  return [{ type: 'text', text: JSON.stringify(value, null, 2) }]
}

function commonImageParameters(provider) {
  const capabilities = provider.capabilities
  const model = {
    type: 'string',
    description: provider.allowCustomModel
      ? `Optional model id; defaults to the configured model. Suggested: ${provider.modelOptions.map(entry => entry.id).join(', ')}.`
      : 'Optional model id; defaults to the configured model.',
    ...(provider.allowCustomModel ? {} : { enum: provider.modelOptions.map(entry => entry.id) }),
  }
  const parameters = {
    model,
    size: {
      type: 'string',
      pattern: '^(?:auto|\\d{2,5}[x*]\\d{2,5})$',
      description: SIZE_DESCRIPTION,
    },
    n: {
      type: 'integer',
      minimum: 1,
      maximum: capabilities.maxImages,
      description: `Number of images to return; defaults to 1. Maximum ${capabilities.maxImages}.`,
    },
    name: {
      type: 'string',
      description: 'Optional filename prefix; unsafe characters are replaced.',
    },
  }
  if (capabilities.negativePrompt) {
    parameters.negative = {
      type: 'string',
      description: 'Optional negative prompt describing what should not appear.',
    }
  }
  if (capabilities.promptExtend) {
    parameters.promptExtend = {
      type: 'boolean',
      description: 'Whether the service may rewrite and expand the prompt. When omitted, the service default applies.',
    }
  }
  if (capabilities.seed) {
    parameters.seed = {
      type: 'integer',
      minimum: 0,
      maximum: 2_147_483_647,
      description: 'Optional random seed between 0 and 2147483647.',
    }
  }
  if (capabilities.watermark) {
    parameters.watermark = {
      type: 'boolean',
      description: 'Whether to add a watermark. When omitted, the service default applies.',
    }
  }
  return parameters
}

/** Build the five model-facing tools for one active service. */
function toolsForService(service) {
  const { config } = service
  const provider = providerById(config.provider)
  const capabilities = provider.capabilities
  const parameters = commonImageParameters(provider)
  const generateProperties = {
    prompt: {
      type: 'string',
      description: 'Detailed image description: subject, action, composition, style, lighting, colors, and any text that must appear.',
    },
    ...parameters,
  }
  if (capabilities.promptExtendMode) {
    generateProperties.promptExtendMode = {
      type: 'string',
      enum: ['direct', 'agent'],
      description: "Prompt rewriting mode. 'direct' directly rewrites the prompt; 'agent' uses agentic prompt enhancement and is text-to-image only. When omitted, the service default applies.",
    }
  }
  if (capabilities.enableThinking) {
    generateProperties.enableThinking = {
      type: 'boolean',
      description: `Whether ${provider.label} may use thinking mode. Effective only when promptExtend is true; omitted uses the service default.`,
    }
  }
  const editProperties = {
    prompt: {
      type: 'string',
      description: 'Editing instruction: what to change and what to preserve in the reference image(s).',
    },
    images: {
      type: 'array',
      items: { type: 'string' },
      minItems: 1,
      maxItems: capabilities.maxReferenceImages,
      description: capabilities.editingUrls
        ? `1-${capabilities.maxReferenceImages} reference images: local paths in an allowed image directory or public http(s) URLs.`
        : `1-${capabilities.maxReferenceImages} local reference images: paths in an allowed image directory. Download remote images into an allowed directory first.`,
    },
    ...parameters,
  }
  const editInputDescription = capabilities.editingUrls
    ? `Provide 1-${capabilities.maxReferenceImages} reference images as local image paths or public http(s) URLs. `
    : `Provide 1-${capabilities.maxReferenceImages} local reference image files; download remote images into an allowed directory first. `
  return [
    {
      name: 'imaging_generate',
      description:
        `Generate one or more images from a text prompt with ${provider.displayName}. `
        + 'Use when the user asks to draw, illustrate, render, or create a new picture. '
        + 'For changing an existing image, use imaging_edit instead. '
        + 'Images are saved locally when possible, returned inline when attachment storage succeeds, and recorded in imaging_history. '
        + `Each successful request is billed by ${provider.label}.`,
      parameters: {
        type: 'object',
        properties: generateProperties,
        required: ['prompt'],
        additionalProperties: false,
      },
      output: {
        schema: { type: 'object' },
        render: renderImages,
      },
      timeoutMs: config.timeoutMs,
      host: 'independent',
      async execute(args, exec) {
        return service.generate(argumentsFrom(args), exec)
      },
    },
    {
      name: 'imaging_edit',
      description:
        `Edit or transform one or more existing images with ${provider.displayName} using an instruction prompt. `
        + editInputDescription
        + 'Local paths may point inside the current session workspace, the configured outputDir, $DSH_HOME/imaging, '
        + `or $DSH_HOME/attachments; ${referenceFormatLabels(provider)} up to 10 MiB each are accepted. `
        + 'Use imaging_generate to create a picture from text instead. '
        + 'Edited images are saved locally when possible, returned inline when attachment storage succeeds, and recorded in imaging_history. '
        + `Each successful request is billed by ${provider.label}.`,
      parameters: {
        type: 'object',
        properties: editProperties,
        required: ['prompt', 'images'],
        additionalProperties: false,
      },
      output: {
        schema: { type: 'object' },
        render: renderImages,
      },
      timeoutMs: config.timeoutMs,
      host: 'independent',
      async execute(args, exec) {
        return service.edit(argumentsFrom(args), exec)
      },
    },
    {
      name: 'imaging_history',
      description:
        'List or search successful image generations and edits from the local history manifest, newest first. '
        + 'Shows prompts, models, settings, source images for edits, and saved file paths. '
        + 'Search query terms are matched against prompts, ignoring case and Latin diacritics; all terms must match. '
        + 'Reads only local data and never calls an image provider or returns credentials.',
      parameters: {
        type: 'object',
        properties: {
          limit: {
            type: 'integer',
            minimum: 1,
            maximum: HISTORY_MAX_LIMIT,
            description: `How many recent records to return; defaults to ${HISTORY_DEFAULT_LIMIT}.`,
          },
          offset: {
            type: 'integer',
            minimum: 0,
            maximum: HISTORY_MAX_OFFSET,
            description: 'How many of the newest records to skip before this page; defaults to 0.',
          },
          includeHidden: {
            type: 'boolean',
            description: 'Whether to include records hidden from the gallery; defaults to false.',
          },
          query: {
            type: 'string',
            maxLength: HISTORY_QUERY_MAX_LENGTH,
            description: 'Optional prompt text to search for; all whitespace-separated terms must match, case- and diacritic-insensitively.',
          },
          kind: {
            type: 'string',
            enum: ['all', 'generate', 'edit'],
            description: 'Optional operation kind filter; defaults to all.',
          },
          provider: {
            type: 'string',
            enum: [...Object.keys(PROVIDERS), 'all'],
            description: 'Optional provider id filter; omit or use all for every provider.',
          },
        },
        additionalProperties: false,
      },
      output: {
        schema: { type: 'object' },
        render: renderJSON,
      },
      host: 'independent',
      async execute(args) {
        const input = argumentsFrom(args)
        const limit = boundedInteger(input.limit, HISTORY_DEFAULT_LIMIT, 1, HISTORY_MAX_LIMIT, 'limit')
        const offset = boundedInteger(input.offset, 0, 0, HISTORY_MAX_OFFSET, 'offset')
        return service.history(limit, offset, {
          includeHidden: input.includeHidden === true,
          query: input.query,
          kind: input.kind,
          provider: input.provider,
        })
      },
    },
    {
      name: 'imaging_status',
      description:
        'Show the configured image provider, endpoint, model, output directory, history file, timeout, '
        + 'retry policy, image limits, and whether an API key is available. Never returns the key itself.',
      parameters: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
      output: {
        schema: { type: 'object' },
        render: renderJSON,
      },
      host: 'independent',
      async execute() {
        return service.status()
      },
    },
    {
      name: 'imaging_models',
      description: 'List the configured provider model options, the current default model, and its image limits.',
      parameters: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
      output: {
        schema: { type: 'object' },
        render: renderJSON,
      },
      host: 'independent',
      async execute() {
        return service.models()
      },
    },
  ]
}

/** Platform command used to reveal a saved image in the system file manager. */
export function revealFileCommand(filePath, platform = process.platform) {
  const target = resolve(filePath)
  if (platform === 'win32') return { command: 'explorer.exe', args: ['/select,', target] }
  if (platform === 'darwin') return { command: 'open', args: ['-R', target] }
  if (platform === 'linux') return { command: 'xdg-open', args: [dirname(target)] }
  return null
}

function revealFileInFileManager(filePath) {
  const spec = revealFileCommand(filePath)
  if (!spec) {
    return Promise.reject(new Error(`Showing a file in the file manager is not supported on ${process.platform}`))
  }
  return new Promise((resolvePromise, reject) => {
    let settled = false
    let child
    try {
      child = spawn(spec.command, spec.args, { detached: true, stdio: 'ignore' })
    } catch (error) {
      reject(error)
      return
    }
    child.once('error', error => {
      if (settled) return
      settled = true
      reject(error)
    })
    child.once('spawn', () => {
      if (settled) return
      settled = true
      child.unref()
      resolvePromise()
    })
  })
}

function configurationAvailable(ctx) {
  const entry = ctx?.fiber?.entry
  const editor = optionalService(ctx, 'configEditor')
  return Boolean(entry && editor && typeof editor.edit === 'function')
}

/** One active Host service shared by the agent tools and the browser control route. */
export function createImagingService(ctx, rawConfig = {}) {
  const config = normalizeConfig(rawConfig)
  const service = {
    ctx,
    config,

    tools() {
      return toolsForService(service)
    },

    async generate(args = {}, exec = {}) {
      return generateImage(ctx, config, args, exec)
    },

    async edit(args = {}, exec = {}) {
      return editImage(ctx, config, args, exec)
    },

    async history(limit = HISTORY_DEFAULT_LIMIT, offset = 0, options = {}) {
      return readHistory(limit, offset, options)
    },

    async deleteHistory(entryId, options = {}) {
      const entry = await findHistoryEntry(String(entryId ?? ''))
      if (!entry) {
        const error = new Error(`History entry not found: ${entryId}`)
        error.status = 404
        throw error
      }
      const deleteFiles = options.deleteFiles === true
      const changed = deleteFiles
        ? await removeHistoryRecord(entry.id)
        : await setHistoryRecordHidden(entry.id, true)
      if (!changed) {
        const error = new Error(`History entry not found: ${entryId}`)
        error.status = 404
        throw error
      }
      const fileResult = deleteFiles
        ? await removeRecordImageFiles(config, entry)
        : { deletedFiles: [], failedFiles: [], skippedFiles: [], freedBytes: 0 }
      const attachmentPreviews = new Set((Array.isArray(entry.images) ? entry.images : [])
        .map(image => image?.attachment?.attachmentId)
        .filter(id => typeof id === 'string'))
      return {
        removed: true,
        hidden: !deleteFiles,
        entryId: entry.id,
        deleteFiles,
        deletedFiles: fileResult.deletedFiles,
        failedFiles: fileResult.failedFiles,
        skippedFiles: fileResult.skippedFiles,
        freedBytes: fileResult.freedBytes,
        attachmentPreviewsKept: attachmentPreviews.size,
      }
    },

    async unhideHistory(entryId) {
      const entry = await findHistoryEntry(String(entryId ?? ''))
      if (!entry) {
        const error = new Error(`History entry not found: ${entryId}`)
        error.status = 404
        throw error
      }
      if (entry.hidden !== true) return { restored: false, entryId: entry.id, hidden: false }
      const changed = await setHistoryRecordHidden(entry.id, false)
      if (!changed) {
        const error = new Error(`History entry not found: ${entryId}`)
        error.status = 404
        throw error
      }
      return { restored: true, entryId: entry.id, hidden: false }
    },

    async status() {
      const key = await resolveApiKey(ctx, config.apiKeyEnv)
      const attachments = attachmentService(ctx)
      const provider = providerById(config.provider)
      const endpoints = endpointsFor(config)
      return {
        provider: config.provider,
        providerLabel: provider.displayName,
        baseURL: config.baseURL,
        endpoint: endpoints.generate,
        editEndpoint: endpoints.edit,
        region: provider.id === 'qwencloud' ? regionOf(config.baseURL) : null,
        model: config.model,
        modelSuggestions: provider.modelOptions.map(entry => ({ ...entry })),
        allowCustomModel: provider.allowCustomModel,
        capabilities: { ...provider.capabilities },
        apiKeyEnv: config.apiKeyEnv,
        keyReady: Boolean(key.key),
        keySource: key.source || null,
        outputDir: config.outputDir,
        historyFile: manifestFile(),
        timeoutMs: config.timeoutMs,
        rateLimitRetries: config.rateLimitRetries,
        maxImages: provider.capabilities.maxImages,
        maxReferenceImages: provider.capabilities.maxReferenceImages,
        inlinePreview: Boolean(attachments && typeof attachments.saveImage === 'function'),
        configEditable: configurationAvailable(ctx),
      }
    },

    async models() {
      const provider = providerById(config.provider)
      const endpoints = endpointsFor(config)
      return {
        provider: config.provider,
        providerLabel: provider.displayName,
        defaultModel: config.model,
        endpoint: endpoints.generate,
        editEndpoint: endpoints.edit,
        region: provider.id === 'qwencloud' ? regionOf(config.baseURL) : null,
        allowCustomModel: provider.allowCustomModel,
        maxImages: provider.capabilities.maxImages,
        maxReferenceImages: provider.capabilities.maxReferenceImages,
        capabilities: { ...provider.capabilities },
        models: provider.modelOptions.map(entry => ({ ...entry })),
      }
    },

    async rerunHistory(entryId, exec = {}) {
      const entry = await findHistoryEntry(String(entryId ?? ''))
      if (!entry) throw new Error(`History entry not found: ${entryId}`)
      assertHistoryProvider(entry, config)
      const parameters = entry.parameters && typeof entry.parameters === 'object' ? entry.parameters : {}
      const args = {
        prompt: entry.prompt,
        ...(entry.model ? { model: entry.model } : {}),
        ...(entry.size ? { size: entry.size } : {}),
        n: parameters.n ?? 1,
        ...(parameters.negativePrompt !== undefined ? { negative: parameters.negativePrompt } : {}),
        ...(parameters.promptExtend !== undefined ? { promptExtend: parameters.promptExtend } : {}),
        ...(parameters.promptExtendMode !== undefined ? { promptExtendMode: parameters.promptExtendMode } : {}),
        ...(parameters.enableThinking !== undefined ? { enableThinking: parameters.enableThinking } : {}),
        ...(parameters.watermark !== undefined ? { watermark: parameters.watermark } : {}),
        name: parameters.name ?? (entry.kind === 'edit' ? 'edit' : 'image'),
      }
      if (entry.kind === 'edit') {
        const images = Array.isArray(entry.sourceImages) ? entry.sourceImages : []
        if (images.length === 0) throw new Error('This edit entry has no reference images to rerun')
        args.images = images
        return editImage(ctx, config, args, exec, { extraAllowedFiles: images })
      }
      return generateImage(ctx, config, args, exec)
    },

    async editHistory(entryId, imageIndex, prompt, exec = {}) {
      if (typeof prompt !== 'string' || prompt.trim() === '') {
        throw new Error('prompt must be a non-empty string')
      }
      const entry = await findHistoryEntry(String(entryId ?? ''))
      if (!entry) throw new Error(`History entry not found: ${entryId}`)
      assertHistoryProvider(entry, config)
      const images = Array.isArray(entry.images) ? entry.images : []
      if (!Number.isInteger(imageIndex) || imageIndex < 0 || imageIndex >= images.length) {
        throw new Error('History image index is out of range')
      }
      const source = images[imageIndex]
      if (!source || typeof source.path !== 'string' || !existsSync(source.path)) {
        throw new Error('Selected history image is not available on disk')
      }
      const parameters = entry.parameters && typeof entry.parameters === 'object' ? entry.parameters : {}
      const baseName = typeof parameters.name === 'string' && parameters.name.trim() !== ''
        ? parameters.name.trim()
        : (entry.kind === 'edit' ? 'edit' : 'image')
      const args = {
        prompt: prompt.trim(),
        images: [source.path],
        ...(entry.model ? { model: entry.model } : {}),
        ...(entry.size ? { size: entry.size } : {}),
        n: 1,
        ...(parameters.negativePrompt !== undefined ? { negative: parameters.negativePrompt } : {}),
        ...(parameters.promptExtend !== undefined ? { promptExtend: parameters.promptExtend } : {}),
        ...(parameters.watermark !== undefined ? { watermark: parameters.watermark } : {}),
        name: `${baseName}-edit`,
      }
      return editImage(ctx, config, args, exec, { extraAllowedFiles: [source.path] })
    },

    async historyImage(entryId, imageIndex, preview = false) {
      const entry = await findHistoryEntry(String(entryId ?? ''))
      if (!entry) {
        const error = new Error('History entry not found')
        error.status = 404
        throw error
      }
      const images = Array.isArray(entry.images) ? entry.images : []
      if (!Number.isInteger(imageIndex) || imageIndex < 0 || imageIndex >= images.length) {
        const error = new Error('History image index is out of range')
        error.status = 404
        throw error
      }
      const image = images[imageIndex]
      if (!image || typeof image.path !== 'string') {
        const error = new Error('This history image has no saved local copy')
        error.status = 404
        throw error
      }
      let info
      try {
        info = await stat(image.path)
      } catch {
        const error = new Error('History image file is missing')
        error.status = 404
        throw error
      }
      if (!info.isFile()) {
        const error = new Error('History image path is not a regular file')
        error.status = 404
        throw error
      }
      if (info.size > MAX_IMAGE_BYTES) {
        const error = new Error('History image exceeds the 50 MiB limit')
        error.status = 413
        throw error
      }
      if (preview && image.attachment && typeof image.attachment === 'object') {
        const attachments = attachmentService(ctx)
        if (attachments && typeof attachments.readImageRequest === 'function') {
          try {
            const variant = await attachments.readImageRequest(image.attachment, {
              width: 480,
              height: 480,
              maxImageBytes: 512 * 1024,
              imageTargetBytes: 256 * 1024,
            })
            return {
              buffer: Buffer.from(variant.data),
              mediaType: variant.mediaType,
              fileName: typeof image.fileName === 'string' ? image.fileName : 'image',
            }
          } catch {
            // The original file below is still a valid fallback preview.
          }
        }
      }
      const buffer = await readFile(image.path)
      return {
        buffer,
        mediaType: sniffMediaType(buffer, typeof image.mediaType === 'string' ? image.mediaType : 'image/png'),
        fileName: typeof image.fileName === 'string' ? image.fileName : 'image',
      }
    },

    async revealHistoryImage(entryId, imageIndex) {
      const entry = await findHistoryEntry(String(entryId ?? ''))
      if (!entry) {
        const error = new Error('History entry not found')
        error.status = 404
        throw error
      }
      const images = Array.isArray(entry.images) ? entry.images : []
      if (!Number.isInteger(imageIndex) || imageIndex < 0 || imageIndex >= images.length) {
        const error = new Error('History image index is out of range')
        error.status = 404
        throw error
      }
      const image = images[imageIndex]
      if (!image || typeof image.path !== 'string' || !existsSync(image.path)) {
        const error = new Error('Selected history image is not available on disk')
        error.status = 404
        throw error
      }
      let info
      try {
        info = await stat(image.path)
      } catch {
        const error = new Error('Selected history image is not available on disk')
        error.status = 404
        throw error
      }
      if (!info.isFile()) {
        const error = new Error('Selected history image is not a regular file')
        error.status = 404
        throw error
      }
      await revealFileInFileManager(image.path)
      return {
        revealed: true,
        entryId: entry.id,
        imageIndex,
        fileName: typeof image.fileName === 'string' ? image.fileName : '',
      }
    },

    async settings() {
      const status = await service.status()
      const credentials = optionalService(ctx, 'credentials')
      let keyMasked = null
      if (credentials && typeof credentials.describe === 'function') {
        try {
          const info = await credentials.describe(config.apiKeyEnv)
          if (info && typeof info.masked === 'string' && info.masked !== '') keyMasked = info.masked
        } catch {
          // A describe failure must not hide the rest of the settings form.
        }
      }
      const keyEditable = Boolean(
        credentials
        && typeof credentials.set === 'function'
        && typeof credentials.unset === 'function',
      )
      return {
        config: {
          provider: config.provider,
          baseURL: config.baseURL,
          model: config.model,
          apiKeyEnv: config.apiKeyEnv,
          timeoutMs: config.timeoutMs,
          rateLimitRetries: config.rateLimitRetries,
          outputDir: config.outputDir,
        },
        keyReady: status.keyReady,
        keySource: status.keySource,
        keyMasked,
        keyStored: Boolean(keyMasked),
        keyEditable,
        providers: providerMetadata(),
        historyFile: status.historyFile,
        configEditable: status.configEditable,
      }
    },

    async saveApiKey(value) {
      const credentials = optionalService(ctx, 'credentials')
      if (!credentials || typeof credentials.set !== 'function') {
        throw new Error('Credential storage is unavailable in this profile')
      }
      const key = normalizeApiKeyValue(value)
      await credentials.set(config.apiKeyEnv, key)
      return { saved: true, apiKeyEnv: config.apiKeyEnv }
    },

    async clearApiKey() {
      const credentials = optionalService(ctx, 'credentials')
      if (!credentials || typeof credentials.unset !== 'function') {
        throw new Error('Credential storage is unavailable in this profile')
      }
      await credentials.unset(config.apiKeyEnv)
      return { cleared: true, apiKeyEnv: config.apiKeyEnv }
    },

    async saveSettings(input = {}) {
      const nextConfig = normalizeConfig(input && typeof input === 'object' && !Array.isArray(input) ? input : {})
      const entry = ctx?.fiber?.entry
      const editor = optionalService(ctx, 'configEditor')
      if (!entry || !editor || typeof editor.edit !== 'function') {
        throw new Error('Configuration cannot be saved in this profile because the configuration editor is unavailable')
      }
      const next = {
        provider: nextConfig.provider,
        baseURL: nextConfig.baseURL,
        model: nextConfig.model,
        apiKeyEnv: nextConfig.apiKeyEnv,
        timeoutMs: nextConfig.timeoutMs,
        rateLimitRetries: nextConfig.rateLimitRetries,
        outputDir: nextConfig.outputDir,
      }
      await editor.edit(entry, current => ({
        ...(current && typeof current === 'object' && !Array.isArray(current) ? current : {}),
        ...next,
      }))
      return { saved: true, config: next }
    },
  }
  return service
}

/** Create the five model-facing tools bound to one plugin configuration. */
export function createTools(ctx, rawConfig = {}) {
  return createImagingService(ctx, rawConfig).tools()
}

const IMAGING_RPC_PREFIX = '/imaging-rpc'
const MAX_RPC_BODY_BYTES = 256 * 1024

function responseJson(response, status, value) {
  if (response.destroyed || response.writableEnded) return
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  })
  response.end(JSON.stringify(value))
}

async function readRpcBody(request) {
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > MAX_RPC_BODY_BYTES) throw new Error('Request body is too large')
    chunks.push(chunk)
  }
  if (chunks.length === 0) return null
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

/** Dispatch one browser RPC endpoint to the shared Host service. */
export async function handleImagingRpc(service, endpoint, payload, exec = {}) {
  const input = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {}
  switch (endpoint) {
    case 'status':
      return service.status()
    case 'history/list': {
      const limit = boundedInteger(input.limit, HISTORY_MAX_LIMIT, 1, HISTORY_MAX_LIMIT, 'limit')
      const offset = boundedInteger(input.offset, 0, 0, HISTORY_MAX_OFFSET, 'offset')
      return service.history(limit, offset, {
        includeHidden: input.includeHidden === true,
        query: input.query,
        kind: input.kind,
        provider: input.provider,
      })
    }
    case 'history/rerun':
      return service.rerunHistory(String(input.entryId ?? ''), exec)
    case 'history/edit':
      return service.editHistory(
        String(input.entryId ?? ''),
        Number(input.imageIndex ?? 0),
        typeof input.prompt === 'string' ? input.prompt : '',
        exec,
      )
    case 'history/delete':
      return service.deleteHistory(String(input.entryId ?? ''), { deleteFiles: input.deleteFiles === true })
    case 'history/unhide':
      return service.unhideHistory(String(input.entryId ?? ''))
    case 'history/reveal':
      return service.revealHistoryImage(String(input.entryId ?? ''), Number(input.imageIndex ?? 0))
    case 'config/get':
      return service.settings()
    case 'config/save':
      return service.saveSettings(input)
    case 'config/key/set':
      return service.saveApiKey(typeof input.apiKey === 'string' ? input.apiKey : '')
    case 'config/key/clear':
      return service.clearApiKey()
    default:
      throw new Error(`Unknown imaging RPC endpoint: ${endpoint}`)
  }
}

/** Node HTTP handler for the Imaging sidebar, settings form, and protected image previews. */
export function createImagingRpcHandler(service) {
  return (request, response) => {
    void (async () => {
      try {
        const url = new URL(request.url ?? '/', 'http://localhost')
        const endpoint = url.pathname.startsWith(`${IMAGING_RPC_PREFIX}/`)
          ? url.pathname.slice(IMAGING_RPC_PREFIX.length + 1)
          : ''

        if (endpoint === 'image') {
          if (request.method !== 'GET') {
            responseJson(response, 405, { ok: false, error: { code: 'imaging/method', message: 'Method not allowed' } })
            return
          }
          try {
            const image = await service.historyImage(
              url.searchParams.get('id') ?? '',
              Number(url.searchParams.get('index') ?? '0'),
              url.searchParams.get('preview') === '1',
            )
            response.writeHead(200, {
              'content-type': image.mediaType,
              'content-length': String(image.buffer.byteLength),
              'cache-control': 'private, no-store',
              'x-content-type-options': 'nosniff',
            })
            response.end(image.buffer)
          } catch (error) {
            responseJson(response, error?.status ?? 404, {
              ok: false,
              error: { code: 'imaging/image', message: errorMessage(error) },
            })
          }
          return
        }

        if (request.method !== 'POST') {
          responseJson(response, 405, { ok: false, error: { code: 'imaging/method', message: 'Method not allowed' } })
          return
        }
        if (!/^[a-z]+(?:\/[a-z]+)*$/.test(endpoint)) {
          responseJson(response, 404, { ok: false, error: { code: 'imaging/method', message: 'Unknown endpoint' } })
          return
        }

        const controller = new AbortController()
        response.once('close', () => {
          if (!response.writableEnded) controller.abort()
        })
        try {
          const body = await readRpcBody(request)
          const value = await handleImagingRpc(
            service,
            endpoint,
            body?.payload ?? null,
            { signal: controller.signal },
          )
          responseJson(response, 200, { ok: true, value })
        } catch (error) {
          responseJson(response, 200, {
            ok: false,
            error: { code: 'imaging/failed', message: errorMessage(error) },
          })
        }
      } catch (error) {
        responseJson(response, 400, {
          ok: false,
          error: { code: 'imaging/failed', message: errorMessage(error) },
        })
      }
    })()
  }
}

/** Register the imaging tools and browser RPC route for the lifetime of this Host plugin. */
export function apply(ctx, rawConfig = {}) {
  const service = createImagingService(ctx, rawConfig)
  for (const tool of service.tools()) {
    ctx.effect(() => ctx.tools.register(tool), `dsh-imaging: ${tool.name}`)
  }
  if (typeof ctx.inject === 'function') {
    ctx.inject(['webServer'], webCtx => {
      const handler = createImagingRpcHandler(service)
      webCtx.effect(
        () => webCtx.webServer.register({
          kind: 'prefix',
          path: IMAGING_RPC_PREFIX,
          auth: 'required',
          handler,
        }),
        'dsh-imaging: browser RPC route',
      )
    })
  }
}
