/** Host tools for Qwen Image generation through QwenCloud's OpenAI-compatible API. */

import { randomBytes } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

export const inject = ['tools']

export const DEFAULT_BASE_URL = 'https://eu-central-1.maas.qwencloudapi.com/compatible-mode'
export const DEFAULT_MODEL = 'qwen-image-3.0'
export const DEFAULT_API_KEY_ENV = 'QWENCLOUD_API_KEY'
export const SUPPORTED_MODELS = Object.freeze([
  { id: 'qwen-image-3.0', label: 'Qwen Image 3.0', note: 'Standard model; lower cost.' },
  { id: 'qwen-image-3.0-pro', label: 'Qwen Image 3.0 Pro', note: 'Higher quality; higher cost.' },
])

const SUPPORTED_MODEL_IDS = new Set(SUPPORTED_MODELS.map(model => model.id))
const DEFAULT_TIMEOUT_MS = 600_000
const MIN_TIMEOUT_MS = 1_000
const MAX_TIMEOUT_MS = 3_600_000
const MAX_IMAGES = 6
const MAX_IMAGE_BYTES = 50 * 1024 * 1024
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
}

function dshHome() {
  return process.env.DSH_HOME || join(homedir(), '.dsh')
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
  const baseURL = normalizeBaseURL(input.baseURL)
  const model = input.model === undefined || input.model === null
    ? DEFAULT_MODEL
    : String(input.model).trim()
  if (!SUPPORTED_MODEL_IDS.has(model)) {
    throw new Error(`model must be one of: ${SUPPORTED_MODELS.map(entry => entry.id).join(', ')}`)
  }
  const apiKeyEnv = input.apiKeyEnv === undefined || input.apiKeyEnv === null
    ? DEFAULT_API_KEY_ENV
    : String(input.apiKeyEnv).trim()
  if (!API_KEY_ENV_RE.test(apiKeyEnv)) {
    throw new Error('apiKeyEnv must be a valid environment-variable name such as QWENCLOUD_API_KEY')
  }
  let timeoutMs = DEFAULT_TIMEOUT_MS
  if (input.timeoutMs !== undefined && input.timeoutMs !== null) {
    timeoutMs = Number(input.timeoutMs)
    if (!Number.isInteger(timeoutMs) || timeoutMs < MIN_TIMEOUT_MS || timeoutMs > MAX_TIMEOUT_MS) {
      throw new Error(`timeoutMs must be an integer between ${MIN_TIMEOUT_MS} and ${MAX_TIMEOUT_MS}`)
    }
  }
  const outputDir = input.outputDir === undefined || input.outputDir === null || String(input.outputDir).trim() === ''
    ? join(dshHome(), 'imaging')
    : resolve(String(input.outputDir).trim())
  return Object.freeze({ baseURL, model, apiKeyEnv, timeoutMs, outputDir })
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

/** Translate model arguments into the JSON body accepted by the QwenCloud Images API. */
export function buildImageRequest(args = {}, config = {}) {
  if (args === null || typeof args !== 'object' || Array.isArray(args)) {
    throw new Error('arguments must be an object')
  }
  if (typeof args.prompt !== 'string' || args.prompt.trim() === '') {
    throw new Error('prompt must be a non-empty string')
  }
  const model = String(args.model ?? config.model ?? DEFAULT_MODEL).trim()
  if (!SUPPORTED_MODEL_IDS.has(model)) {
    throw new Error(`model must be one of: ${SUPPORTED_MODELS.map(entry => entry.id).join(', ')}`)
  }

  const body = {
    model,
    prompt: args.prompt.trim(),
    size: normalizeSize(args.size),
    n: boundedInteger(args.n, 1, 1, MAX_IMAGES, 'n'),
    response_format: 'b64_json',
  }

  if (args.negative !== undefined && args.negative !== null) {
    if (typeof args.negative !== 'string') throw new Error('negative must be a string')
    if (args.negative.trim() !== '') body.negative_prompt = args.negative.trim()
  }

  const promptExtend = optionalBoolean(args.promptExtend, 'promptExtend')
  if (promptExtend !== undefined) body.prompt_extend = promptExtend

  if (args.seed !== undefined && args.seed !== null) {
    body.seed = boundedInteger(args.seed, 0, 0, 2_147_483_647, 'seed')
  }

  const watermark = optionalBoolean(args.watermark, 'watermark')
  if (watermark !== undefined) body.watermark = watermark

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

function argumentsFrom(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function responseError(response, text) {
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
  return new Error(`QwenCloud image request failed (HTTP ${response.status})${detail ? `: ${detail}` : ''}${suffix}`)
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

/** Decode the base64 or URL image entries returned by QwenCloud. */
export async function decodeImages(parsed, signal) {
  if (parsed?.error) {
    const error = parsed.error
    const message = typeof error === 'string'
      ? error
      : error.message || JSON.stringify(error)
    throw new Error(`QwenCloud image error: ${message}`)
  }
  const items = Array.isArray(parsed?.data) ? parsed.data : []
  if (items.length === 0) throw new Error('QwenCloud returned no image data')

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
      if (!response.ok) throw new Error(`QwenCloud image download failed: HTTP ${response.status}`)
      const declared = Number(response.headers.get('content-length'))
      if (Number.isFinite(declared) && declared > MAX_IMAGE_BYTES) {
        throw new Error('QwenCloud image download exceeds the 50 MiB limit')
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

  if (images.length === 0) throw new Error('QwenCloud response contained no usable image')
  return images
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
    if (timedOut) throw new Error(`QwenCloud image request timed out after ${timeoutMs} ms`)
    if (callerSignal?.aborted) {
      if (callerSignal.reason instanceof Error) throw callerSignal.reason
      const aborted = new Error('Operation aborted')
      aborted.name = 'AbortError'
      throw aborted
    }
    throw error
  } finally {
    clearTimeout(timer)
    callerSignal?.removeEventListener('abort', forwardAbort)
  }
}

function attachmentService(ctx) {
  try {
    return typeof ctx?.get === 'function' ? ctx.get('attachments') : undefined
  } catch {
    return undefined
  }
}

async function generateImage(ctx, config, args, exec) {
  const body = buildImageRequest(args, config)
  const key = await resolveApiKey(ctx, config.apiKeyEnv)
  if (!key.key) {
    throw new Error(
      `No API key found under ${config.apiKeyEnv}. Save that credential in DSH or set apiKeyEnv `
      + 'to the name of an existing QwenCloud credential reference.',
    )
  }

  const endpoint = apiEndpoint(config.baseURL)
  const result = await runWithTimeout(exec?.signal, config.timeoutMs, async signal => {
    let response
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key.key}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(body),
        signal,
      })
    } catch (error) {
      if (signal.aborted) throw error
      throw new Error(
        `Could not reach QwenCloud: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error },
      )
    }
    const text = await response.text()
    if (!response.ok) throw responseError(response, text)
    let parsed
    try {
      parsed = JSON.parse(text)
    } catch {
      throw new Error(`QwenCloud returned non-JSON: ${text.slice(0, 300)}`)
    }
    const images = await decodeImages(parsed, signal)
    return { parsed, images }
  })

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
  const stem = safeStem(args.name)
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
      `QwenCloud generated ${saved.length} image(s), but none could be stored locally or attached: ${reasons.join('; ')}`,
    )
  }

  const lines = [
    `Generated ${saved.length} image${saved.length === 1 ? '' : 's'} with ${body.model} at ${body.size}.`,
  ]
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

  return {
    message: lines.join('\n'),
    provider: 'qwencloud',
    endpoint,
    region: regionOf(config.baseURL),
    model: body.model,
    size: body.size,
    keySource: key.source || null,
    images: retained,
    usage: result.parsed.usage && typeof result.parsed.usage === 'object' && !Array.isArray(result.parsed.usage)
      ? result.parsed.usage
      : {},
  }
}

function renderImages(_args, value) {
  const blocks = [{
    type: 'text',
    text: typeof value?.message === 'string' ? value.message : 'Image generation finished.',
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

/** Create the three model-facing tools bound to one plugin configuration. */
export function createTools(ctx, rawConfig = {}) {
  const config = normalizeConfig(rawConfig)
  return [
    {
      name: 'imaging_generate',
      description:
        'Generate one or more images from a text prompt with QwenCloud Qwen Image 3.0. '
        + 'Use when the user asks to draw, illustrate, render, or create a picture. '
        + 'Each image is saved locally and returned as an inline image. '
        + 'Text-to-image only; each successful request is billed by QwenCloud.',
      parameters: {
        type: 'object',
        properties: {
          prompt: {
            type: 'string',
            description: 'Detailed image description: subject, action, composition, style, lighting, colors, and any text that must appear.',
          },
          model: {
            type: 'string',
            enum: SUPPORTED_MODELS.map(entry => entry.id),
            description: 'Optional model id; defaults to the configured model.',
          },
          size: {
            type: 'string',
            pattern: '^(?:auto|\\d{2,5}[x*]\\d{2,5})$',
            description: 'Output size as WIDTHxHEIGHT (x or * separator), for example 1024x1024, or auto. Total area must be from 262144 to 4194304 pixels with an aspect ratio from 1:8 to 8:1. Defaults to 1024x1024.',
          },
          n: {
            type: 'integer',
            minimum: 1,
            maximum: MAX_IMAGES,
            description: `Number of images to generate; defaults to 1. Maximum ${MAX_IMAGES}.`,
          },
          negative: {
            type: 'string',
            description: 'Optional negative prompt describing what should not appear.',
          },
          promptExtend: {
            type: 'boolean',
            description: 'Whether the service may rewrite and expand the prompt. When omitted, the service default applies.',
          },
          seed: {
            type: 'integer',
            minimum: 0,
            maximum: 2_147_483_647,
            description: 'Optional random seed between 0 and 2147483647.',
          },
          watermark: {
            type: 'boolean',
            description: 'Whether to add a watermark. When omitted, the service default applies.',
          },
          name: {
            type: 'string',
            description: 'Optional filename prefix; unsafe characters are replaced.',
          },
        },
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
        return generateImage(ctx, config, argumentsFrom(args), exec)
      },
    },
    {
      name: 'imaging_status',
      description:
        'Show the configured Qwen Image backend, endpoint, model, output directory, timeout, '
        + 'and whether an API key is available. Never returns the key itself.',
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
        const key = await resolveApiKey(ctx, config.apiKeyEnv)
        const attachments = attachmentService(ctx)
        return {
          baseURL: config.baseURL,
          endpoint: apiEndpoint(config.baseURL),
          region: regionOf(config.baseURL),
          model: config.model,
          supportedModels: SUPPORTED_MODELS.map(entry => entry.id),
          apiKeyEnv: config.apiKeyEnv,
          keyReady: Boolean(key.key),
          keySource: key.source || null,
          outputDir: config.outputDir,
          timeoutMs: config.timeoutMs,
          maxImages: MAX_IMAGES,
          inlinePreview: Boolean(attachments && typeof attachments.saveImage === 'function'),
        }
      },
    },
    {
      name: 'imaging_models',
      description: 'List the supported Qwen Image model ids and the current default model.',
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
        return {
          defaultModel: config.model,
          endpoint: apiEndpoint(config.baseURL),
          region: regionOf(config.baseURL),
          models: SUPPORTED_MODELS.map(entry => ({ ...entry })),
        }
      },
    },
  ]
}

/** Register the imaging tools for the lifetime of this Host plugin. */
export function apply(ctx, rawConfig = {}) {
  for (const tool of createTools(ctx, rawConfig)) {
    ctx.effect(() => ctx.tools.register(tool), `dsh-imaging: ${tool.name}`)
  }
}
