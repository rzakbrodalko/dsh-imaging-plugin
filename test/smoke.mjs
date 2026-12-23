import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  apiEndpoint,
  apply,
  buildImageRequest,
  createTools,
  decodeImages,
  normalizeConfig,
  normalizeSize,
  resolveApiKey,
  sniffMediaType,
} from '../index.js'

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2ZQAAAABJRU5ErkJggg==',
  'base64',
)
const SECRET = 'sk-test-only-never-return-this'

assert.equal(apiEndpoint('https://eu-central-1.maas.qwencloudapi.com/compatible-mode'), 'https://eu-central-1.maas.qwencloudapi.com/compatible-mode/v1/images/generations')
assert.equal(apiEndpoint('https://example.test/compatible-mode/'), 'https://example.test/compatible-mode/v1/images/generations')
assert.equal(apiEndpoint('https://example.test/compatible-mode/v1'), 'https://example.test/compatible-mode/v1/images/generations')
assert.equal(apiEndpoint('https://example.test/compatible-mode/v1/images/generations'), 'https://example.test/compatible-mode/v1/images/generations')
assert.equal(apiEndpoint('https://example.test/v1/images/generations'), 'https://example.test/v1/images/generations')

assert.equal(normalizeSize('1024*1024'), '1024x1024')
assert.equal(normalizeSize('auto'), 'auto')
assert.equal(normalizeSize(undefined), '1024x1024')
assert.equal(normalizeSize('2048x512'), '2048x512')
assert.throws(() => normalizeSize('huge'), /WIDTHxHEIGHT/)
assert.throws(() => normalizeSize('256x256'), /262144/)

const defaults = normalizeConfig({})
assert.equal(defaults.model, 'qwen-image-3.0')
assert.equal(defaults.apiKeyEnv, 'QWENCLOUD_API_KEY')
assert.equal(defaults.timeoutMs, 600000)
assert.throws(() => normalizeConfig({ apiKeyEnv: 'not a reference' }), /apiKeyEnv/)
assert.throws(() => normalizeConfig({ model: 'unknown' }), /model must be one of/)
assert.throws(() => normalizeConfig({ timeoutMs: 10 }), /timeoutMs/)
assert.throws(() => normalizeConfig({ baseURL: 'file:///tmp/api' }), /http or https/)

const body = buildImageRequest(
  {
    prompt: 'a cat',
    n: 3,
    size: '1024x1024',
    negative: 'blur',
    promptExtend: false,
    seed: 7,
    watermark: false,
  },
  { model: 'qwen-image-3.0-pro' },
)
assert.equal(body.model, 'qwen-image-3.0-pro')
assert.equal(body.n, 3)
assert.equal(body.negative_prompt, 'blur')
assert.equal(body.prompt_extend, false)
assert.equal(body.seed, 7)
assert.equal(body.watermark, false)
assert.equal(body.response_format, 'b64_json')
assert.throws(() => buildImageRequest({ prompt: '' }), /prompt/)
assert.throws(() => buildImageRequest({ prompt: 'x', n: 7 }), /n must be/)
assert.throws(() => buildImageRequest({ prompt: 'x', seed: 2147483648 }), /seed/)
assert.throws(() => buildImageRequest({ prompt: 'x', model: 'bad' }), /model must be/)

assert.equal(sniffMediaType(PNG), 'image/png')
assert.equal(sniffMediaType(Buffer.from([0xff, 0xd8, 0xff, 0x00])), 'image/jpeg')
assert.equal(sniffMediaType(Buffer.from('RIFF0000WEBP')), 'image/webp')
assert.equal(sniffMediaType(Buffer.from('GIF89a')), 'image/gif')

const registered = []
const disposers = []
const stubContext = {
  effect(run) {
    const disposer = run()
    disposers.push(disposer)
    return disposer
  },
  tools: {
    register(tool) {
      registered.push(tool)
      return () => {}
    },
  },
  get() {
    return undefined
  },
}
apply(stubContext, {})
assert.deepEqual(
  registered.map(tool => tool.name).sort(),
  ['imaging_generate', 'imaging_models', 'imaging_status'],
)
assert.equal(disposers.length, 3)
assert.ok(disposers.every(disposer => typeof disposer === 'function'))

const oldKey = process.env.QWENCLOUD_API_KEY
process.env.QWENCLOUD_API_KEY = SECRET
try {
  const envKey = await resolveApiKey({ get: () => undefined }, 'QWENCLOUD_API_KEY')
  assert.equal(envKey.key, SECRET)
  assert.match(envKey.source, /environment/)
} finally {
  if (oldKey === undefined) delete process.env.QWENCLOUD_API_KEY
  else process.env.QWENCLOUD_API_KEY = oldKey
}

const requests = []
const server = createServer(async (request, response) => {
  const chunks = []
  for await (const chunk of request) chunks.push(chunk)
  const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  requests.push({ url: request.url, method: request.method, headers: request.headers, payload })
  response.writeHead(200, { 'content-type': 'application/json', 'x-request-id': 'req_test' })
  response.end(JSON.stringify({
    created: 1,
    data: [{ b64_json: PNG.toString('base64') }],
    usage: { output_image_count: 1, output_width: 1, output_height: 1 },
  }))
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const baseURL = `http://127.0.0.1:${server.address().port}/compatible-mode`
const directory = mkdtempSync(join(tmpdir(), 'dsh-imaging-plugin-test-'))

try {
  const credentialRefs = []
  const savedAttachments = []
  const ctx = {
    effect(run) { return run() },
    tools: { register() { return () => {} } },
    get(service) {
      if (service === 'credentials') {
        return {
          async resolve(ref) {
            credentialRefs.push(ref)
            return { value: SECRET, source: 'test credential store' }
          },
        }
      }
      if (service === 'attachments') {
        return {
          async saveImage(input) {
            savedAttachments.push(input)
            return {
              attachmentId: `sha256:${input.name}`,
              mediaType: input.mediaType,
              bytes: input.data.byteLength,
              width: 1,
              height: 1,
              name: input.name,
            }
          },
        }
      }
      return undefined
    },
  }

  const tools = createTools(ctx, {
    baseURL,
    model: 'qwen-image-3.0',
    apiKeyEnv: 'QWENCLOUD_API_KEY',
    outputDir: directory,
  })
  const generate = tools.find(tool => tool.name === 'imaging_generate')
  const status = tools.find(tool => tool.name === 'imaging_status')
  const models = tools.find(tool => tool.name === 'imaging_models')

  const value = await generate.execute(
    { prompt: 'a test image', n: 1, size: '1024x1024', name: 'Test / image' },
    { signal: new AbortController().signal },
  )
  assert.equal(requests.length, 1)
  assert.equal(requests[0].method, 'POST')
  assert.equal(requests[0].url, '/compatible-mode/v1/images/generations')
  assert.equal(requests[0].headers.authorization, `Bearer ${SECRET}`)
  assert.equal(requests[0].payload.prompt, 'a test image')
  assert.equal(requests[0].payload.n, 1)
  assert.equal(requests[0].payload.response_format, 'b64_json')
  assert.equal(savedAttachments.length, 1)
  assert.deepEqual(Buffer.from(savedAttachments[0].data), PNG)

  assert.equal(value.images.length, 1)
  assert.equal(existsSync(value.images[0].path), true)
  assert.deepEqual(readFileSync(value.images[0].path), PNG)
  assert.match(value.images[0].fileName, /^Test_image_\d{14}_[0-9a-f]{8}\.png$/)
  assert.ok(value.images[0].path.startsWith(directory))
  assert.equal(value.images[0].attachment.attachmentId, `sha256:${value.images[0].fileName}`)
  assert.ok(!JSON.stringify(value).includes(SECRET))

  const blocks = generate.output.render({}, value)
  assert.equal(blocks[0].type, 'text')
  assert.equal(blocks[1].type, 'image')
  assert.deepEqual(blocks[1].attachment, value.images[0].attachment)

  const state = await status.execute({}, { signal: new AbortController().signal })
  assert.equal(state.keyReady, true)
  assert.equal(state.keySource, 'test credential store')
  assert.equal(state.endpoint, `${baseURL}/v1/images/generations`)
  assert.equal(state.region, 'custom')
  assert.equal(state.inlinePreview, true)
  assert.equal(state.apiKeyEnv, 'QWENCLOUD_API_KEY')
  assert.deepEqual(credentialRefs, ['QWENCLOUD_API_KEY', 'QWENCLOUD_API_KEY'])
  assert.ok(!JSON.stringify(state).includes(SECRET))

  const modelList = await models.execute({}, { signal: new AbortController().signal })
  assert.deepEqual(modelList.models.map(model => model.id), ['qwen-image-3.0', 'qwen-image-3.0-pro'])
  assert.equal(modelList.defaultModel, 'qwen-image-3.0')

  const blockedOutput = join(directory, 'not-a-directory')
  writeFileSync(blockedOutput, 'blocked')
  const [resilientGenerate] = createTools(ctx, { baseURL, outputDir: blockedOutput })
  const inlineOnly = await resilientGenerate.execute(
    { prompt: 'still inline', name: 'inline-only' },
    { signal: new AbortController().signal },
  )
  assert.equal(requests.length, 2)
  assert.equal(inlineOnly.images.length, 1)
  assert.equal(inlineOnly.images[0].path, undefined)
  assert.ok(inlineOnly.images[0].attachment)
  assert.match(inlineOnly.images[0].localError, /Could not prepare image output directory/)
  assert.match(inlineOnly.message, /local copy not saved/)
  assert.equal(resilientGenerate.output.render({}, inlineOnly).filter(block => block.type === 'image').length, 1)

  const brokenAttachmentsContext = {
    effect(run) { return run() },
    tools: { register() { return () => {} } },
    get(service) {
      if (service === 'credentials') {
        return { resolve: async () => ({ value: SECRET, source: 'test credential store' }) }
      }
      if (service === 'attachments') {
        return { saveImage: async () => { throw new Error('attachment store offline') } }
      }
      return undefined
    },
  }
  const [localCopyGenerate] = createTools(brokenAttachmentsContext, { baseURL, outputDir: directory })
  const localOnly = await localCopyGenerate.execute(
    { prompt: 'local fallback', name: 'local-fallback' },
    { signal: new AbortController().signal },
  )
  assert.equal(requests.length, 3)
  assert.equal(localOnly.images.length, 1)
  assert.equal(existsSync(localOnly.images[0].path), true)
  assert.equal(localOnly.images[0].attachment, undefined)
  assert.match(localOnly.images[0].attachmentError, /attachment store offline/)
  assert.match(localOnly.message, /Some images have no inline preview/)
  assert.equal(localCopyGenerate.output.render({}, localOnly).filter(block => block.type === 'image').length, 0)

  const noKeyTools = createTools(
    { effect(run) { return run() }, tools: { register() { return () => {} } }, get: () => undefined },
    { baseURL, apiKeyEnv: 'EXPECTED_MISSING_KEY' },
  )
  const noKeyGenerate = noKeyTools.find(tool => tool.name === 'imaging_generate')
  const previous = process.env.EXPECTED_MISSING_KEY
  delete process.env.EXPECTED_MISSING_KEY
  try {
    await assert.rejects(
      noKeyGenerate.execute({ prompt: 'missing key' }, { signal: new AbortController().signal }),
      /EXPECTED_MISSING_KEY/,
    )
  } finally {
    if (previous !== undefined) process.env.EXPECTED_MISSING_KEY = previous
  }
  assert.equal(requests.length, 3)

  await assert.rejects(
    decodeImages({ error: { message: 'bad prompt', code: 'InvalidParameter' } }),
    /bad prompt/,
  )
  await assert.rejects(decodeImages({ data: [] }), /no image data/)
} finally {
  await new Promise(resolve => server.close(resolve))
  rmSync(directory, { recursive: true, force: true })
}

const errorServer = createServer((_request, response) => {
  response.writeHead(400, { 'content-type': 'application/json', 'x-request-id': 'req_bad' })
  response.end(JSON.stringify({
    error: { message: 'bad prompt for test', code: 'InvalidParameter', type: 'invalid_request_error' },
  }))
})
await new Promise(resolve => errorServer.listen(0, '127.0.0.1', resolve))
try {
  const ctx = {
    effect(run) { return run() },
    tools: { register() { return () => {} } },
    get(service) {
      if (service === 'credentials') return { resolve: async () => ({ value: SECRET, source: 'test' }) }
      return undefined
    },
  }
  const [generate] = createTools(ctx, {
    baseURL: `http://127.0.0.1:${errorServer.address().port}/compatible-mode`,
    outputDir: join(tmpdir(), 'dsh-imaging-plugin-not-written'),
  })
  await assert.rejects(
    generate.execute({ prompt: 'test' }, { signal: new AbortController().signal }),
    error => {
      assert.match(error.message, /HTTP 400/)
      assert.match(error.message, /InvalidParameter/)
      assert.match(error.message, /bad prompt for test/)
      assert.match(error.message, /request ID: req_bad/)
      assert.ok(!error.message.includes(SECRET))
      return true
    },
  )
} finally {
  await new Promise(resolve => errorServer.close(resolve))
}

console.log('dsh-imaging-plugin smoke: ok')
