import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  apiEndpoint,
  apply,
  buildEditRequest,
  buildImageRequest,
  createImagingRpcHandler,
  createImagingService,
  createTools,
  decodeImages,
  endpointsFor,
  normalizeConfig,
  normalizeSearchText,
  normalizeSize,
  providerMetadata,
  readHistory,
  revealFileCommand,
  resolveApiKey,
  resolveReferenceImages,
  sniffMediaType,
  sniffReferenceImageType,
} from '../index.js'

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2ZQAAAABJRU5ErkJggg==',
  'base64',
)
const PNG_SECOND = Buffer.concat([PNG, Buffer.from([0])])
const SECRET = 'sk-test-only-never-return-this'

assert.equal(apiEndpoint('https://eu-central-1.maas.qwencloudapi.com/compatible-mode'), 'https://eu-central-1.maas.qwencloudapi.com/compatible-mode/v1/images/generations')
assert.equal(apiEndpoint('https://example.test/compatible-mode/'), 'https://example.test/compatible-mode/v1/images/generations')
assert.equal(apiEndpoint('https://example.test/compatible-mode/v1'), 'https://example.test/compatible-mode/v1/images/generations')
assert.equal(apiEndpoint('https://example.test/compatible-mode/v1/images/generations'), 'https://example.test/compatible-mode/v1/images/generations')
assert.equal(apiEndpoint('https://example.test/v1/images/generations'), 'https://example.test/v1/images/generations')

assert.equal(normalizeSize('1024*1024'), '1024x1024')
assert.equal(normalizeSize('auto'), 'auto')
assert.equal(normalizeSize(undefined), '1024x1024')
assert.equal(normalizeSearchText('  Święta Łódź  '), 'swieta lodz')
assert.equal(normalizeSearchText('ŚWIĘTA'), 'swieta')
const revealWin = revealFileCommand('image.png', 'win32')
assert.equal(revealWin.command, 'explorer.exe')
assert.equal(revealWin.args[0], '/select,')
assert.match(revealWin.args[1], /image\.png$/)
const revealMac = revealFileCommand('image.png', 'darwin')
assert.equal(revealMac.command, 'open')
assert.deepEqual(revealMac.args[0], '-R')
assert.match(revealMac.args[1], /image\.png$/)
assert.equal(revealFileCommand('image.png', 'plan9'), null)
assert.equal(normalizeSize('2048x512'), '2048x512')
assert.throws(() => normalizeSize('huge'), /WIDTHxHEIGHT/)
assert.throws(() => normalizeSize('256x256'), /262144/)

const defaults = normalizeConfig({})
assert.equal(defaults.model, 'qwen-image-3.0')
assert.equal(defaults.provider, 'qwencloud')
assert.equal(defaults.apiKeyEnv, 'QWENCLOUD_IMAGE_API_KEY')
assert.equal(defaults.timeoutMs, 600000)
assert.equal(defaults.rateLimitRetries, 2)
assert.throws(() => normalizeConfig({ apiKeyEnv: 'not a reference' }), /apiKeyEnv/)
assert.throws(() => normalizeConfig({ model: 'unknown' }), /model must be one of/)
assert.throws(() => normalizeConfig({ timeoutMs: 10 }), /timeoutMs/)
assert.throws(() => normalizeConfig({ rateLimitRetries: 6 }), /rateLimitRetries/)
assert.throws(() => normalizeConfig({ baseURL: 'file:///tmp/api' }), /http or https/)
assert.throws(() => normalizeConfig({ provider: 'missing-provider' }), /provider must be one of/)
const openaiDefaults = normalizeConfig({ provider: 'openai' })
assert.equal(openaiDefaults.provider, 'openai')
assert.equal(openaiDefaults.baseURL, 'https://api.openai.com/v1')
assert.equal(openaiDefaults.model, 'gpt-image-1')
assert.equal(openaiDefaults.apiKeyEnv, 'OPENAI_API_KEY')
assert.equal(normalizeConfig({ provider: 'openai', model: 'custom-image-model' }).model, 'custom-image-model')
assert.deepEqual(providerMetadata().map(provider => provider.id), ['qwencloud', 'openai'])
assert.equal(endpointsFor({ provider: 'qwencloud', baseURL: 'https://example.test/compatible-mode' }).edit, 'https://example.test/compatible-mode/v1/images/generations')
assert.equal(endpointsFor({ provider: 'openai', baseURL: 'https://api.openai.com/v1' }).generate, 'https://api.openai.com/v1/images/generations')
assert.equal(endpointsFor({ provider: 'openai', baseURL: 'https://api.openai.com' }).edit, 'https://api.openai.com/v1/images/edits')
assert.equal(endpointsFor({ provider: 'openai', baseURL: 'https://gateway.test/v1/images/generations' }).edit, 'https://gateway.test/v1/images/edits')

const body = buildImageRequest(
  {
    prompt: 'a cat',
    n: 3,
    size: '1024x1024',
    negative: 'blur',
    promptExtend: false,
    promptExtendMode: 'direct',
    enableThinking: false,
    seed: 7,
    watermark: false,
  },
  { model: 'qwen-image-3.0-pro' },
)
assert.equal(body.model, 'qwen-image-3.0-pro')
assert.equal(body.n, 3)
assert.equal(body.negative_prompt, 'blur')
assert.equal(body.prompt_extend, false)
assert.equal(body.prompt_extend_mode, 'direct')
assert.equal(body.enable_thinking, false)
assert.equal(body.seed, 7)
assert.equal(body.watermark, false)
assert.equal(body.response_format, 'b64_json')
assert.throws(() => buildImageRequest({ prompt: '' }), /prompt/)
assert.throws(() => buildImageRequest({ prompt: 'x', n: 7 }), /n must be/)
assert.throws(() => buildImageRequest({ prompt: 'x', seed: 2147483648 }), /seed/)
assert.throws(() => buildImageRequest({ prompt: 'x', model: 'bad' }), /model must be/)
assert.throws(() => buildImageRequest({ prompt: 'x', promptExtendMode: 'fast' }), /promptExtendMode/)
assert.throws(() => buildImageRequest({ prompt: 'x', enableThinking: 'yes' }), /enableThinking/)
assert.throws(
  () => buildImageRequest({ prompt: 'x', promptExtendMode: 'direct' }, {}, { allowPromptControls: false }),
  /only supported for text-to-image/,
)

const editBody = buildEditRequest({ prompt: 'make it blue', images: ['a.png'] })
assert.equal(editBody.image, 'a.png')
const multiEditBody = buildEditRequest({ prompt: 'make it blue', images: ['a.png', 'https://example.test/b.png'] })
assert.deepEqual(multiEditBody.image, ['a.png', 'https://example.test/b.png'])
assert.throws(() => buildEditRequest({ prompt: 'x', images: [] }), /1 to 3/)
assert.throws(() => buildEditRequest({ prompt: 'x', images: ['a', 'b', 'c', 'd'] }), /1 to 3/)
assert.throws(() => buildEditRequest({ prompt: 'x', images: [42] }), /non-empty path or URL/)
assert.throws(() => buildEditRequest({ prompt: 'x', images: ['a.png'], promptExtendMode: 'direct' }), /only supported for text-to-image/)
const openaiBody = buildImageRequest({ prompt: 'a cat', n: 2, size: '1024x1024' }, { provider: 'openai', model: 'gpt-image-1' })
assert.deepEqual(openaiBody, { model: 'gpt-image-1', prompt: 'a cat', size: '1024x1024', n: 2 })
assert.throws(() => buildImageRequest({ prompt: 'x', seed: 1 }, { provider: 'openai' }), /does not support these arguments: seed/)
assert.throws(() => buildImageRequest({ prompt: 'x', negative: 'blur' }, { provider: 'openai' }), /does not support these arguments: negative/)
const openaiEditBody = buildEditRequest({ prompt: 'make it blue', images: ['a.png'] }, { provider: 'openai', model: 'gpt-image-1' })
assert.deepEqual(openaiEditBody, { model: 'gpt-image-1', prompt: 'make it blue', size: '1024x1024', n: 1 })

assert.equal(sniffMediaType(PNG), 'image/png')
assert.equal(sniffMediaType(Buffer.from([0xff, 0xd8, 0xff, 0x00])), 'image/jpeg')
assert.equal(sniffMediaType(Buffer.from('RIFF0000WEBP')), 'image/webp')
assert.equal(sniffMediaType(Buffer.from('GIF89a')), 'image/gif')
assert.equal(sniffReferenceImageType(PNG), 'image/png')
assert.equal(sniffReferenceImageType(Buffer.from('BM')), 'image/bmp')
assert.equal(sniffReferenceImageType(Buffer.from([0x49, 0x49, 0x2a, 0x00])), 'image/tiff')
assert.equal(sniffReferenceImageType(Buffer.from('not-an-image')), '')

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
  ['imaging_edit', 'imaging_generate', 'imaging_history', 'imaging_models', 'imaging_status'],
)
assert.equal(disposers.length, 5)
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
  const images = payload.n === 2 ? [PNG, PNG_SECOND] : [PNG]
  response.writeHead(200, { 'content-type': 'application/json', 'x-request-id': 'req_test' })
  response.end(JSON.stringify({
    created: 1,
    data: images.map(buffer => ({ b64_json: buffer.toString('base64') })),
    usage: { output_image_count: images.length, output_width: 1, output_height: 1 },
  }))
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const baseURL = `http://127.0.0.1:${server.address().port}/compatible-mode`
const directory = mkdtempSync(join(tmpdir(), 'dsh-imaging-plugin-test-'))
const oldHome = process.env.DSH_HOME
process.env.DSH_HOME = directory
let outsideDirectory

try {
  const inputPath = join(directory, 'source.png')
  writeFileSync(inputPath, PNG)
  const realInputPath = realpathSync(inputPath)
  const credentialRefs = []
  const savedAttachments = []
  const previewCalls = []
  let savedConfigChange = null
  const ctx = {
    fiber: { entry: { id: 'include:dsh-imaging' } },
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
          async readImageRequest(ref, target) {
            previewCalls.push({ ref, target })
            return { data: new Uint8Array(PNG), mediaType: 'image/png' }
          },
        }
      }
      if (service === 'workingDirectory') {
        return { get: () => directory }
      }
      if (service === 'configEditor') {
        return {
          async edit(entry, change) {
            assert.equal(entry.id, 'include:dsh-imaging')
            savedConfigChange = change({ baseURL: 'old-base-url', model: 'qwen-image-3.0', extra: 'preserved' })
            return savedConfigChange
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
  const edit = tools.find(tool => tool.name === 'imaging_edit')
  const history = tools.find(tool => tool.name === 'imaging_history')
  const status = tools.find(tool => tool.name === 'imaging_status')
  const models = tools.find(tool => tool.name === 'imaging_models')

  const initialHistory = await history.execute({ limit: 5 }, { signal: new AbortController().signal })
  assert.equal(initialHistory.total, 0)
  assert.deepEqual(initialHistory.entries, [])

  const value = await generate.execute(
    {
      prompt: 'a test image',
      n: 1,
      size: '1024x1024',
      name: 'Test / image',
      promptExtendMode: 'direct',
      enableThinking: false,
    },
    { signal: new AbortController().signal, agent: { session: { cwd: directory } } },
  )
  assert.equal(requests.length, 1)
  assert.equal(requests[0].method, 'POST')
  assert.equal(requests[0].url, '/compatible-mode/v1/images/generations')
  assert.equal(requests[0].headers.authorization, `Bearer ${SECRET}`)
  assert.equal(requests[0].payload.prompt, 'a test image')
  assert.equal(requests[0].payload.n, 1)
  assert.equal(requests[0].payload.response_format, 'b64_json')
  assert.equal(requests[0].payload.prompt_extend_mode, 'direct')
  assert.equal(requests[0].payload.enable_thinking, false)
  assert.equal(savedAttachments.length, 1)
  assert.deepEqual(Buffer.from(savedAttachments[0].data), PNG)

  assert.equal(value.kind, 'generate')
  assert.ok(value.historyId)
  assert.equal(value.images.length, 1)
  assert.equal(existsSync(value.images[0].path), true)
  assert.deepEqual(readFileSync(value.images[0].path), PNG)
  assert.match(value.images[0].fileName, /^Test_image_\d{14}_[0-9a-f]{8}\.png$/)
  assert.ok(value.images[0].path.startsWith(directory))
  assert.equal(value.images[0].attachment.attachmentId, `sha256:${value.images[0].fileName}`)
  assert.ok(!JSON.stringify(value).includes(SECRET))

  const manifestPath = join(directory, 'imaging', 'manifest.jsonl')
  assert.equal(existsSync(manifestPath), true)
  const firstRecord = JSON.parse(readFileSync(manifestPath, 'utf8').trim().split('\n')[0])
  assert.equal(firstRecord.kind, 'generate')
  assert.equal(firstRecord.prompt, 'a test image')
  assert.equal(firstRecord.parameters.promptExtendMode, 'direct')
  assert.equal(firstRecord.parameters.enableThinking, false)
  assert.equal(firstRecord.images[0].path, value.images[0].path)
  assert.deepEqual(firstRecord.images[0].attachment, value.images[0].attachment)
  assert.ok(!JSON.stringify(firstRecord).includes(SECRET))
  assert.ok(!JSON.stringify(firstRecord).includes('data:image'))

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
  assert.equal(state.rateLimitRetries, 2)
  assert.equal(state.maxReferenceImages, 3)
  assert.equal(state.historyFile, manifestPath)
  assert.equal(state.configEditable, true)
  assert.ok(credentialRefs.length >= 2)
  assert.ok(credentialRefs.every(ref => ref === 'QWENCLOUD_API_KEY'))
  assert.ok(!JSON.stringify(state).includes(SECRET))

  const modelList = await models.execute({}, { signal: new AbortController().signal })
  assert.deepEqual(modelList.models.map(model => model.id), ['qwen-image-3.0', 'qwen-image-3.0-pro'])
  assert.equal(modelList.defaultModel, 'qwen-image-3.0')
  assert.equal(modelList.maxReferenceImages, 3)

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

  const referenceConfig = normalizeConfig({ outputDir: directory })
  const editExec = { signal: new AbortController().signal, agent: { session: { cwd: directory } } }
  const resolved = await resolveReferenceImages(
    ctx,
    referenceConfig,
    editExec,
    ['source.png', 'https://example.test/ref.png'],
  )
  assert.equal(resolved.values[0], `data:image/png;base64,${PNG.toString('base64')}`)
  assert.equal(resolved.values[1], 'https://example.test/ref.png')
  assert.deepEqual(resolved.sources, [realInputPath, 'https://example.test/ref.png'])

  outsideDirectory = mkdtempSync(join(tmpdir(), 'dsh-imaging-outside-'))
  const outsideImage = join(outsideDirectory, 'outside.png')
  writeFileSync(outsideImage, PNG)
  await assert.rejects(
    resolveReferenceImages(ctx, referenceConfig, editExec, [outsideImage]),
    /outside the allowed image directories/,
  )
  const trustedOutside = await resolveReferenceImages(
    ctx,
    referenceConfig,
    editExec,
    [outsideImage],
    { extraAllowedFiles: [outsideImage] },
  )
  assert.equal(trustedOutside.values[0], `data:image/png;base64,${PNG.toString('base64')}`)
  assert.deepEqual(trustedOutside.sources, [realpathSync(outsideImage)])
  const oversizedImage = join(directory, 'oversized.png')
  writeFileSync(oversizedImage, Buffer.alloc(10 * 1024 * 1024 + 1))
  await assert.rejects(
    resolveReferenceImages(ctx, referenceConfig, editExec, [oversizedImage]),
    /exceeds the 10 MiB limit/,
  )
  await assert.rejects(
    resolveReferenceImages(ctx, referenceConfig, editExec, ['data:image/png;base64,AAAA']),
    /Unsupported reference image URL scheme/,
  )

  const editValue = await edit.execute(
    {
      prompt: 'turn it into a blue scene',
      images: ['source.png', 'https://example.test/ref.png'],
      size: '1024x1024',
      n: 1,
      name: 'edit result',
      seed: 11,
    },
    editExec,
  )
  assert.equal(requests.length, 4)
  assert.equal(requests[3].url, '/compatible-mode/v1/images/generations')
  assert.deepEqual(requests[3].payload.image, [
    `data:image/png;base64,${PNG.toString('base64')}`,
    'https://example.test/ref.png',
  ])
  assert.equal(requests[3].payload.prompt, 'turn it into a blue scene')
  assert.equal(requests[3].payload.seed, 11)
  assert.equal(requests[3].payload.prompt_extend_mode, undefined)
  assert.equal(editValue.kind, 'edit')
  assert.deepEqual(editValue.sourceImages, [realInputPath, 'https://example.test/ref.png'])
  assert.ok(editValue.historyId)
  assert.equal(editValue.images.length, 1)
  assert.ok(editValue.images[0].path)
  assert.equal(editValue.images[0].attachment.attachmentId, `sha256:${editValue.images[0].fileName}`)

  const singleEdit = await edit.execute(
    { prompt: 'single reference edit', images: ['source.png'], name: 'single' },
    editExec,
  )
  assert.equal(requests.length, 5)
  assert.equal(requests[4].payload.image, `data:image/png;base64,${PNG.toString('base64')}`)
  assert.equal(singleEdit.kind, 'edit')
  assert.deepEqual(singleEdit.sourceImages, [realInputPath])

  const recent = await history.execute({ limit: 2 }, { signal: new AbortController().signal })
  assert.equal(recent.total, 5)
  assert.equal(recent.returned, 2)
  assert.equal(recent.skippedLines, 0)
  assert.equal(recent.entries[0].kind, 'edit')
  assert.equal(recent.entries[0].prompt, 'single reference edit')
  assert.equal(recent.entries[0].sourceImages[0], realInputPath)
  assert.equal(recent.entries[1].kind, 'edit')
  assert.equal(recent.entries[1].parameters.seed, 11)
  assert.equal(recent.entries[1].images[0].exists, true)
  assert.ok(!JSON.stringify(recent).includes('data:image'))
  assert.ok(!JSON.stringify(recent).includes(SECRET))
  const olderPage = await history.execute(
    { limit: 2, offset: 2 },
    { signal: new AbortController().signal },
  )
  assert.equal(olderPage.offset, 2)
  assert.equal(olderPage.returned, 2)
  assert.equal(olderPage.hasMore, true)
  assert.ok(olderPage.entries.every(entry => entry.id !== recent.entries[0].id))
  const searchedPage = await history.execute(
    { limit: 10, query: 'SINGLE reference', kind: 'edit', provider: 'qwencloud' },
    { signal: new AbortController().signal },
  )
  assert.equal(searchedPage.total, 1)
  assert.equal(searchedPage.entries[0].prompt, 'single reference edit')
  assert.equal(searchedPage.query, 'SINGLE reference')
  assert.equal(searchedPage.kind, 'edit')
  assert.equal(searchedPage.provider, 'qwencloud')
  assert.ok(searchedPage.providers.some(provider => provider.id === 'qwencloud'))

  writeFileSync(manifestPath, `${readFileSync(manifestPath, 'utf8')}{broken json}\n`)
  const withBrokenLine = await readHistory(3)
  assert.equal(withBrokenLine.total, 5)
  assert.equal(withBrokenLine.skippedLines, 1)
  assert.equal(withBrokenLine.returned, 3)
  assert.equal(withBrokenLine.storage.imageCount, 4)
  assert.equal(withBrokenLine.storage.imagesBytes, PNG.length * 4)
  const firstPage = await readHistory(2, 0)
  assert.equal(firstPage.offset, 0)
  assert.equal(firstPage.limit, 2)
  assert.equal(firstPage.hasMore, true)
  const secondPage = await readHistory(2, 2)
  assert.equal(secondPage.offset, 2)
  assert.equal(secondPage.returned, 2)
  assert.equal(secondPage.hasMore, true)
  const thirdPage = await readHistory(2, 4)
  assert.equal(thirdPage.offset, 4)
  assert.equal(thirdPage.returned, 1)
  assert.equal(thirdPage.hasMore, false)
  assert.equal(
    new Set([...firstPage.entries, ...secondPage.entries, ...thirdPage.entries].map(entry => entry.id)).size,
    5,
  )
  const searched = await readHistory(50, 0, { query: 'SINGLE reference' })
  assert.equal(searched.total, 1)
  assert.equal(searched.entries[0].prompt, 'single reference edit')
  assert.equal(searched.query, 'SINGLE reference')
  const andSearchMiss = await readHistory(50, 0, { query: 'reference blue' })
  assert.equal(andSearchMiss.total, 0)
  assert.equal(andSearchMiss.hiddenCount, 0)
  assert.equal(andSearchMiss.manifestTotal, 5)
  const generateOnly = await readHistory(50, 0, { kind: 'generate' })
  const editOnly = await readHistory(50, 0, { kind: 'edit' })
  assert.equal(generateOnly.total, 3)
  assert.equal(editOnly.total, 2)
  assert.ok(generateOnly.entries.every(entry => entry.kind === 'generate'))
  assert.ok(editOnly.entries.every(entry => entry.kind === 'edit'))
  const qwenOnly = await readHistory(50, 0, { provider: 'qwencloud' })
  const openaiOnly = await readHistory(50, 0, { provider: 'openai' })
  assert.equal(qwenOnly.total, 5)
  assert.equal(openaiOnly.total, 0)
  assert.deepEqual(qwenOnly.providers.map(provider => provider.id), ['qwencloud'])
  await assert.rejects(readHistory(10, 0, { query: 'x'.repeat(201) }), /query must be at most/)
  await assert.rejects(readHistory(10, 0, { kind: 'unknown' }), /kind must be/)
  await assert.rejects(readHistory(10, 0, { provider: 'unknown' }), /provider must be/)
  await assert.rejects(readHistory(10, 0, { query: 42 }), /query must be a string/)

  const service = createImagingService(ctx, {
    baseURL,
    model: 'qwen-image-3.0',
    apiKeyEnv: 'QWENCLOUD_API_KEY',
    outputDir: directory,
  })
  const serviceStatus = await service.status()
  assert.equal(serviceStatus.configEditable, true)
  const settings = await service.settings()
  assert.equal(settings.config.provider, 'qwencloud')
  assert.equal(settings.config.baseURL, baseURL)
  assert.equal(settings.config.outputDir, directory)
  assert.equal(settings.configEditable, true)
  assert.deepEqual(settings.providers.map(provider => provider.id), ['qwencloud', 'openai'])
  assert.equal(settings.providers.find(provider => provider.id === 'openai').defaultApiKeyEnv, 'OPENAI_API_KEY')
  assert.ok(!JSON.stringify(settings).includes(SECRET))

  const savedSettings = await service.saveSettings({
    baseURL,
    model: 'qwen-image-3.0-pro',
    apiKeyEnv: 'QWENCLOUD_API_KEY',
    timeoutMs: 600001,
    rateLimitRetries: 1,
    outputDir: directory,
  })
  assert.equal(savedSettings.saved, true)
  assert.equal(savedSettings.config.model, 'qwen-image-3.0-pro')
  assert.equal(savedConfigChange.model, 'qwen-image-3.0-pro')
  assert.equal(savedConfigChange.timeoutMs, 600001)
  assert.equal(savedConfigChange.rateLimitRetries, 1)
  assert.equal(savedConfigChange.extra, 'preserved')

  const servedImage = await service.historyImage(singleEdit.historyId, 0)
  assert.deepEqual(servedImage.buffer, PNG)
  assert.equal(servedImage.mediaType, 'image/png')
  assert.equal(previewCalls.length, 0)
  const servedPreview = await service.historyImage(singleEdit.historyId, 0, true)
  assert.deepEqual(servedPreview.buffer, PNG)
  assert.equal(previewCalls.length, 1)
  assert.equal(previewCalls[0].target.maxImageBytes, 512 * 1024)
  await assert.rejects(service.historyImage('missing-entry', 0), /History entry not found/)
  await assert.rejects(service.revealHistoryImage('missing-entry', 0), /History entry not found/)
  await assert.rejects(service.revealHistoryImage(value.historyId, 99), /out of range/)

  const rerunEdit = await service.rerunHistory(editValue.historyId, { signal: new AbortController().signal })
  assert.equal(requests.length, 6)
  assert.deepEqual(requests[5].payload.image, [
    `data:image/png;base64,${PNG.toString('base64')}`,
    'https://example.test/ref.png',
  ])
  assert.equal(requests[5].payload.seed, undefined)
  assert.equal(rerunEdit.kind, 'edit')
  assert.equal(rerunEdit.sourceImages[1], 'https://example.test/ref.png')

  const rerunGenerate = await service.rerunHistory(value.historyId, { signal: new AbortController().signal })
  assert.equal(requests.length, 7)
  assert.equal(requests[6].payload.prompt, 'a test image')
  assert.equal(requests[6].payload.prompt_extend_mode, 'direct')
  assert.equal(requests[6].payload.enable_thinking, false)
  assert.equal(requests[6].payload.seed, undefined)
  assert.equal(rerunGenerate.kind, 'generate')

  const editFromHistory = await service.editHistory(
    singleEdit.historyId,
    0,
    'make this image warmer',
    { signal: new AbortController().signal },
  )
  assert.equal(requests.length, 8)
  assert.equal(requests[7].payload.image, `data:image/png;base64,${PNG.toString('base64')}`)
  assert.equal(requests[7].payload.prompt, 'make this image warmer')
  assert.equal(editFromHistory.kind, 'edit')

  const manualEditId = 'manual-workspace-edit'
  const manualEdit = {
    version: 1,
    id: manualEditId,
    createdAt: new Date().toISOString(),
    kind: 'edit',
    model: 'qwen-image-3.0',
    prompt: 'rerun a workspace source',
    size: '1024x1024',
    parameters: { n: 1 },
    sourceImages: [outsideImage],
    images: [{ fileName: 'manual.png', path: singleEdit.images[0].path, mediaType: 'image/png', bytes: PNG.length }],
  }
  writeFileSync(manifestPath, `${readFileSync(manifestPath, 'utf8')}${JSON.stringify(manualEdit)}\n`)
  const rerunOutside = await service.rerunHistory(manualEditId, { signal: new AbortController().signal })
  assert.equal(requests.length, 9)
  assert.equal(requests[8].payload.image, `data:image/png;base64,${PNG.toString('base64')}`)
  assert.equal(rerunOutside.kind, 'edit')

  const rpcServer = createServer(createImagingRpcHandler(service))
  await new Promise(resolve => rpcServer.listen(0, '127.0.0.1', resolve))
  try {
    const rpcBase = `http://127.0.0.1:${rpcServer.address().port}/imaging-rpc`
    const rpcPost = async (endpoint, payload) => {
      const response = await fetch(`${rpcBase}/${endpoint}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ payload }),
      })
      assert.equal(response.status, 200)
      return response.json()
    }
    const rpcStatus = await rpcPost('status', null)
    assert.equal(rpcStatus.ok, true)
    assert.equal(rpcStatus.value.keyReady, true)
    assert.equal(rpcStatus.value.configEditable, true)
    const rpcHistory = await rpcPost('history/list', { limit: 2 })
    assert.equal(rpcHistory.ok, true)
    assert.equal(rpcHistory.value.entries.length, 2)
    const rpcOlderPage = await rpcPost('history/list', { limit: 2, offset: 2 })
    assert.equal(rpcOlderPage.ok, true)
    assert.equal(rpcOlderPage.value.offset, 2)
    assert.equal(rpcOlderPage.value.returned, 2)
    assert.equal(rpcOlderPage.value.hasMore, true)
    assert.ok(rpcOlderPage.value.storage.imagesBytes >= PNG.length)
    const rpcSearch = await rpcPost('history/list', { limit: 50, query: 'SINGLE reference', kind: 'edit', provider: 'qwencloud' })
    assert.equal(rpcSearch.ok, true)
    assert.equal(rpcSearch.value.total, 1)
    assert.equal(rpcSearch.value.entries[0].prompt, 'single reference edit')
    assert.equal(rpcSearch.value.kind, 'edit')
    assert.equal(rpcSearch.value.provider, 'qwencloud')
    const rpcImage = await fetch(`${rpcBase}/image?id=${encodeURIComponent(singleEdit.historyId)}&index=0`)
    assert.equal(rpcImage.status, 200)
    assert.equal(rpcImage.headers.get('content-type'), 'image/png')
    assert.deepEqual(Buffer.from(await rpcImage.arrayBuffer()), PNG)
    const rpcPreview = await fetch(`${rpcBase}/image?id=${encodeURIComponent(singleEdit.historyId)}&index=0&preview=1`)
    assert.equal(rpcPreview.status, 200)
    assert.deepEqual(Buffer.from(await rpcPreview.arrayBuffer()), PNG)
    assert.equal(previewCalls.length, 2)
    const rpcMissing = await fetch(`${rpcBase}/image?id=missing-entry&index=0`)
    assert.equal(rpcMissing.status, 404)

    const multi = await generate.execute(
      { prompt: 'a two-image generation', n: 2, name: 'multi' },
      { signal: new AbortController().signal },
    )
    assert.equal(multi.images.length, 2)
    assert.notEqual(multi.images[0].path, multi.images[1].path)
    assert.deepEqual(await service.historyImage(multi.historyId, 1).then(image => image.buffer), PNG_SECOND)
    const rpcSecond = await fetch(`${rpcBase}/image?id=${encodeURIComponent(multi.historyId)}&index=1`)
    assert.equal(rpcSecond.status, 200)
    assert.equal(rpcSecond.headers.get('content-type'), 'image/png')
    assert.deepEqual(Buffer.from(await rpcSecond.arrayBuffer()), PNG_SECOND)
    const rpcSecondPreview = await fetch(`${rpcBase}/image?id=${encodeURIComponent(multi.historyId)}&index=1&preview=1`)
    assert.equal(rpcSecondPreview.status, 200)
    const rpcOutOfRange = await fetch(`${rpcBase}/image?id=${encodeURIComponent(multi.historyId)}&index=2`)
    assert.equal(rpcOutOfRange.status, 404)
    await assert.rejects(service.historyImage(multi.historyId, 2), /out of range/)

    const beforeVariantEdit = requests.length
    const variantEdit = await service.editHistory(
      multi.historyId,
      1,
      'make the second variant warmer',
      { signal: new AbortController().signal },
    )
    assert.equal(variantEdit.kind, 'edit')
    assert.equal(requests.length, beforeVariantEdit + 1)
    assert.equal(requests[requests.length - 1].payload.image, `data:image/png;base64,${PNG_SECOND.toString('base64')}`)
    assert.equal(requests[requests.length - 1].payload.prompt, 'make the second variant warmer')

    const singlePath = singleEdit.images[0].path
    const beforeHide = await service.history(50, 0)
    const hideResult = await rpcPost('history/delete', { entryId: singleEdit.historyId })
    assert.equal(hideResult.ok, true)
    assert.equal(hideResult.value.hidden, true)
    assert.equal(hideResult.value.deleteFiles, false)
    assert.equal(hideResult.value.deletedFiles.length, 0)
    assert.equal(existsSync(singlePath), true)
    const afterHide = await service.history(50, 0)
    assert.equal(afterHide.total, beforeHide.total - 1)
    assert.equal(afterHide.hiddenCount, 1)
    assert.ok(afterHide.entries.every(entry => entry.id !== singleEdit.historyId))
    const hiddenSearch = await service.history(50, 0, { query: 'single reference' })
    assert.equal(hiddenSearch.total, 0)
    assert.equal(hiddenSearch.hiddenCount, 1)
    assert.equal(hiddenSearch.manifestTotal, beforeHide.manifestTotal)
    assert.equal(afterHide.storage.imageCount, beforeHide.storage.imageCount)
    assert.equal(afterHide.storage.imagesBytes, beforeHide.storage.imagesBytes)
    const hiddenRecord = readFileSync(manifestPath, 'utf8')
      .trim()
      .split('\n')
      .map(line => { try { return JSON.parse(line) } catch { return null } })
      .find(entry => entry && entry.id === singleEdit.historyId)
    assert.equal(hiddenRecord.hidden, true)
    const hiddenPage = await service.history(50, 0, { includeHidden: true })
    assert.equal(hiddenPage.total, beforeHide.total)
    assert.equal(hiddenPage.hiddenCount, 1)
    assert.ok(hiddenPage.entries.some(entry => entry.id === singleEdit.historyId && entry.hidden === true))
    const rpcHiddenPage = await rpcPost('history/list', { limit: 50, includeHidden: true })
    assert.equal(rpcHiddenPage.ok, true)
    assert.equal(rpcHiddenPage.value.hiddenCount, 1)
    assert.ok(rpcHiddenPage.value.entries.some(entry => entry.id === singleEdit.historyId))

    const restoreResult = await rpcPost('history/unhide', { entryId: singleEdit.historyId })
    assert.equal(restoreResult.ok, true)
    assert.equal(restoreResult.value.hidden, false)
    const afterRestore = await service.history(50, 0)
    assert.equal(afterRestore.total, beforeHide.total)
    assert.equal(afterRestore.hiddenCount, 0)
    assert.ok(afterRestore.entries.some(entry => entry.id === singleEdit.historyId))
    assert.equal(afterRestore.storage.imagesBytes, beforeHide.storage.imagesBytes)

    const multiPaths = multi.images.map(image => image.path)
    const beforePermanentDelete = await service.history(50, 0)
    const deleteFilesResult = await rpcPost('history/delete', { entryId: multi.historyId, deleteFiles: true })
    assert.equal(deleteFilesResult.ok, true)
    assert.equal(deleteFilesResult.value.hidden, false)
    assert.equal(deleteFilesResult.value.deleteFiles, true)
    assert.equal(deleteFilesResult.value.deletedFiles.length, 2)
    assert.equal(deleteFilesResult.value.failedFiles.length, 0)
    assert.equal(deleteFilesResult.value.skippedFiles.length, 0)
    assert.equal(deleteFilesResult.value.freedBytes, PNG.length + PNG_SECOND.length)
    assert.ok(multiPaths.every(filePath => !existsSync(filePath)))
    const afterPermanentDelete = await service.history(50, 0)
    assert.equal(afterPermanentDelete.total, beforePermanentDelete.total - 1)
    assert.ok(afterPermanentDelete.entries.every(entry => entry.id !== multi.historyId))
    assert.equal(afterPermanentDelete.storage.imageCount, beforePermanentDelete.storage.imageCount - 2)
    assert.equal(
      afterPermanentDelete.storage.imagesBytes,
      beforePermanentDelete.storage.imagesBytes - PNG.length - PNG_SECOND.length,
    )
    await assert.rejects(service.deleteHistory('missing-entry'), /History entry not found/)
  } finally {
    await new Promise(resolve => rpcServer.close(resolve))
  }

  let storedKey = ''
  const keyWrites = []
  const credentialCtx = {
    effect(run) { return run() },
    tools: { register() { return () => {} } },
    get(service) {
      if (service !== 'credentials') return undefined
      return {
        async resolve() {
          return storedKey ? { value: storedKey, source: 'file' } : undefined
        },
        async describe() {
          return storedKey
            ? { configured: true, source: 'file', writable: true, masked: `sk-…-${storedKey.slice(-3)}` }
            : { configured: false, writable: true }
        },
        async set(ref, value) {
          keyWrites.push({ op: 'set', ref, value })
          storedKey = value
        },
        async unset(ref) {
          keyWrites.push({ op: 'unset', ref })
          storedKey = ''
        },
      }
    },
  }
  const credentialService = createImagingService(credentialCtx, {
    baseURL,
    apiKeyEnv: 'TEST_IMAGING_KEY',
    outputDir: directory,
  })
  let credentialSettings = await credentialService.settings()
  assert.equal(credentialSettings.keyEditable, true)
  assert.equal(credentialSettings.keyStored, false)
  assert.equal(credentialSettings.keyReady, false)
  assert.equal(credentialSettings.keyMasked, null)

  const savedKeyResult = await credentialService.saveApiKey('  sk-new-test-key  ')
  assert.equal(savedKeyResult.saved, true)
  assert.equal(savedKeyResult.apiKeyEnv, 'TEST_IMAGING_KEY')
  assert.deepEqual(keyWrites.at(-1), { op: 'set', ref: 'TEST_IMAGING_KEY', value: 'sk-new-test-key' })
  credentialSettings = await credentialService.settings()
  assert.equal(credentialSettings.keyReady, true)
  assert.equal(credentialSettings.keyStored, true)
  assert.match(credentialSettings.keyMasked, /^sk-…-key$/)
  assert.ok(!JSON.stringify(credentialSettings).includes('sk-new-test-key'))
  await assert.rejects(credentialService.saveApiKey('   '), /non-empty string/)
  await assert.rejects(credentialService.saveApiKey('bad\nkey'), /control characters/)

  const credentialRpcServer = createServer(createImagingRpcHandler(credentialService))
  await new Promise(resolve => credentialRpcServer.listen(0, '127.0.0.1', resolve))
  try {
    const credentialRpcBase = `http://127.0.0.1:${credentialRpcServer.address().port}/imaging-rpc`
    const postKeyRpc = async (endpoint, payload) => {
      const response = await fetch(`${credentialRpcBase}/${endpoint}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ payload }),
      })
      assert.equal(response.status, 200)
      return response.json()
    }
    const keySetRpc = await postKeyRpc('config/key/set', { apiKey: 'sk-rpc-written-key' })
    assert.equal(keySetRpc.ok, true)
    assert.equal(storedKey, 'sk-rpc-written-key')
    assert.ok(!JSON.stringify(keySetRpc).includes('sk-rpc-written-key'))
    const keyClearRpc = await postKeyRpc('config/key/clear', null)
    assert.equal(keyClearRpc.ok, true)
    assert.equal(storedKey, '')
    assert.deepEqual(keyWrites.at(-1), { op: 'unset', ref: 'TEST_IMAGING_KEY' })
  } finally {
    await new Promise(resolve => credentialRpcServer.close(resolve))
  }

  const beforeMissing = requests.length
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
  assert.equal(requests.length, beforeMissing)

  await assert.rejects(
    decodeImages({ error: { message: 'bad prompt', code: 'InvalidParameter' } }),
    /bad prompt/,
  )
  await assert.rejects(decodeImages({ data: [] }), /no image data/)
} finally {
  await new Promise(resolve => server.close(resolve))
  if (outsideDirectory) rmSync(outsideDirectory, { recursive: true, force: true })
  if (oldHome === undefined) delete process.env.DSH_HOME
  else process.env.DSH_HOME = oldHome
  rmSync(directory, { recursive: true, force: true })
}

const openaiHome = mkdtempSync(join(tmpdir(), 'dsh-imaging-plugin-openai-home-'))
const openaiOutput = mkdtempSync(join(tmpdir(), 'dsh-imaging-plugin-openai-output-'))
const oldHomeForOpenAI = process.env.DSH_HOME
process.env.DSH_HOME = openaiHome
const openaiRequests = []
const openaiServer = createServer(async (request, response) => {
  const chunks = []
  for await (const chunk of request) chunks.push(chunk)
  const body = Buffer.concat(chunks)
  const entry = {
    method: request.method,
    url: request.url,
    headers: request.headers,
    contentType: request.headers['content-type'] ?? '',
    body,
  }
  if (request.url === '/v1/images/generations') entry.json = JSON.parse(body.toString('utf8'))
  openaiRequests.push(entry)
  if (request.url === '/v1/images/generations' || request.url === '/v1/images/edits') {
    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ data: [{ b64_json: PNG.toString('base64') }], usage: {} }))
  } else {
    response.writeHead(404, { 'content-type': 'application/json' })
    response.end('{}')
  }
})
await new Promise(resolve => openaiServer.listen(0, '127.0.0.1', resolve))
try {
  const openaiBaseURL = `http://127.0.0.1:${openaiServer.address().port}/v1`
  const ctx = {
    effect(run) { return run() },
    tools: { register() { return () => {} } },
    get(service) {
      if (service === 'credentials') {
        return { resolve: async () => ({ value: 'sk-openai-test', source: 'test' }) }
      }
      if (service === 'attachments') {
        return {
          async saveImage(input) {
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
    provider: 'openai',
    baseURL: openaiBaseURL,
    model: 'gpt-image-1',
    apiKeyEnv: 'OPENAI_API_KEY',
    outputDir: openaiOutput,
  })
  const generate = tools.find(tool => tool.name === 'imaging_generate')
  const edit = tools.find(tool => tool.name === 'imaging_edit')
  const historyTool = tools.find(tool => tool.name === 'imaging_history')
  const statusTool = tools.find(tool => tool.name === 'imaging_status')
  const modelsTool = tools.find(tool => tool.name === 'imaging_models')

  assert.match(generate.description, /OpenAI Images/)
  assert.match(generate.description, /billed by OpenAI/)
  assert.equal(generate.parameters.properties.seed, undefined)
  assert.equal(generate.parameters.properties.promptExtendMode, undefined)
  assert.equal(edit.parameters.properties.seed, undefined)
  assert.equal(generate.parameters.properties.model.enum, undefined)

  const generated = await generate.execute(
    { prompt: 'openai cat', n: 1, size: '1024x1024', name: 'openai-test' },
    { signal: new AbortController().signal },
  )
  assert.equal(openaiRequests.length, 1)
  assert.equal(openaiRequests[0].url, '/v1/images/generations')
  assert.equal(openaiRequests[0].headers.authorization, 'Bearer sk-openai-test')
  assert.deepEqual(openaiRequests[0].json, {
    model: 'gpt-image-1',
    prompt: 'openai cat',
    size: '1024x1024',
    n: 1,
  })
  assert.equal(generated.provider, 'openai')
  assert.equal(generated.providerLabel, 'OpenAI Images')
  assert.equal(generated.images.length, 1)
  assert.equal(existsSync(generated.images[0].path), true)

  const manifest = join(openaiHome, 'imaging', 'manifest.jsonl')
  const openaiRecord = JSON.parse(readFileSync(manifest, 'utf8').trim().split('\n').at(-1))
  assert.equal(openaiRecord.provider, 'openai')
  assert.equal(openaiRecord.providerLabel, 'OpenAI Images')

  const edited = await edit.execute(
    { prompt: 'make it blue', images: [generated.images[0].path], name: 'openai-edit' },
    { signal: new AbortController().signal },
  )
  assert.equal(openaiRequests.length, 2)
  const editRequest = openaiRequests[1]
  assert.equal(editRequest.url, '/v1/images/edits')
  assert.match(editRequest.contentType, /^multipart\/form-data; boundary=/)
  const multipartText = editRequest.body.toString('latin1')
  assert.match(multipartText, /name="model"\r\n\r\ngpt-image-1/)
  assert.match(multipartText, /name="prompt"\r\n\r\nmake it blue/)
  assert.match(multipartText, /name="n"\r\n\r\n1/)
  assert.match(multipartText, /name="size"\r\n\r\n1024x1024/)
  assert.match(multipartText, /name="image"; filename="image\.png"/)
  assert.ok(editRequest.body.includes(PNG))
  assert.equal(edited.provider, 'openai')
  assert.equal(edited.providerLabel, 'OpenAI Images')
  assert.equal(edited.images.length, 1)
  assert.equal(existsSync(edited.images[0].path), true)

  const beforeRemote = openaiRequests.length
  await assert.rejects(
    edit.execute(
      { prompt: 'remote edit', images: ['https://example.test/input.png'] },
      { signal: new AbortController().signal },
    ),
    /requires local image files/,
  )
  assert.equal(openaiRequests.length, beforeRemote)
  const unsupportedGif = join(openaiOutput, 'unsupported.gif')
  writeFileSync(unsupportedGif, Buffer.from('GIF89a-test-data'))
  await assert.rejects(
    edit.execute(
      { prompt: 'gif edit', images: [unsupportedGif] },
      { signal: new AbortController().signal },
    ),
    /OpenAI Images accepts PNG, JPEG, WEBP/,
  )
  assert.equal(openaiRequests.length, beforeRemote)

  const status = await statusTool.execute({}, { signal: new AbortController().signal })
  assert.equal(status.provider, 'openai')
  assert.equal(status.providerLabel, 'OpenAI Images')
  assert.equal(status.endpoint, `${openaiBaseURL}/images/generations`)
  assert.equal(status.editEndpoint, `${openaiBaseURL}/images/edits`)
  assert.equal(status.capabilities.seed, false)
  assert.equal(status.apiKeyEnv, 'OPENAI_API_KEY')
  assert.equal(status.region, null)
  assert.ok(status.modelSuggestions.some(model => model.id === 'gpt-image-1'))
  assert.equal(status.supportedModels, undefined)
  const modelList = await modelsTool.execute({}, { signal: new AbortController().signal })
  assert.equal(modelList.provider, 'openai')
  assert.equal(modelList.allowCustomModel, true)
  assert.ok(modelList.models.some(model => model.id === 'gpt-image-1'))

  const listed = await historyTool.execute({ limit: 10 }, { signal: new AbortController().signal })
  assert.equal(listed.total, 2)
  assert.equal(listed.entries[0].provider, 'openai')
  assert.equal(listed.entries[0].providerLabel, 'OpenAI Images')
  const openaiSearch = await historyTool.execute(
    { limit: 10, query: 'MAKE it blue', kind: 'edit', provider: 'openai' },
    { signal: new AbortController().signal },
  )
  assert.equal(openaiSearch.total, 1)
  assert.equal(openaiSearch.entries[0].prompt, 'make it blue')
  assert.deepEqual(openaiSearch.providers.map(provider => provider.id), ['openai'])

  const qwenService = createImagingService(ctx, {
    baseURL: 'http://127.0.0.1:9/compatible-mode',
    apiKeyEnv: 'QWENCLOUD_IMAGE_API_KEY',
    outputDir: openaiOutput,
  })
  await assert.rejects(qwenService.rerunHistory(generated.historyId), /created with provider "openai"/)
} finally {
  await new Promise(resolve => openaiServer.close(resolve))
  if (oldHomeForOpenAI === undefined) delete process.env.DSH_HOME
  else process.env.DSH_HOME = oldHomeForOpenAI
  rmSync(openaiHome, { recursive: true, force: true })
  rmSync(openaiOutput, { recursive: true, force: true })
}

const errorServer = createServer(async (request, response) => {
  const chunks = []
  for await (const chunk of request) chunks.push(chunk)
  const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  if (payload.prompt === 'unauthorized') {
    response.writeHead(401, { 'content-type': 'application/json', 'x-request-id': 'req_401' })
    response.end(JSON.stringify({ error: { message: 'invalid api key', code: 'InvalidApiKey' } }))
    return
  }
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
  await assert.rejects(
    generate.execute({ prompt: 'unauthorized' }, { signal: new AbortController().signal }),
    error => {
      assert.match(error.message, /HTTP 401/)
      assert.match(error.message, /invalid api key/)
      assert.match(error.message, /QWENCLOUD_IMAGE_API_KEY contains a valid QwenCloud API key/)
      assert.ok(!error.message.includes(SECRET))
      return true
    },
  )
} finally {
  await new Promise(resolve => errorServer.close(resolve))
}

const retryDirectory = mkdtempSync(join(tmpdir(), 'dsh-imaging-plugin-retry-'))
const retryHome = mkdtempSync(join(tmpdir(), 'dsh-imaging-plugin-retry-home-'))
const oldHomeForRetry = process.env.DSH_HOME
process.env.DSH_HOME = retryHome
let rateLimitCalls = 0
let serverErrorCalls = 0
let alwaysLimitedCalls = 0
const retryServer = createServer(async (request, response) => {
  const chunks = []
  for await (const chunk of request) chunks.push(chunk)
  const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  if (payload.prompt === 'retry me') {
    rateLimitCalls += 1
    if (rateLimitCalls === 1) {
      response.writeHead(429, { 'content-type': 'application/json', 'retry-after': '0', 'x-request-id': 'req_rate' })
      response.end(JSON.stringify({ error: { message: 'slow down', code: 'RateLimitExceeded' } }))
      return
    }
  }
  if (payload.prompt === 'server error') {
    serverErrorCalls += 1
    response.writeHead(503, { 'content-type': 'application/json', 'x-request-id': 'req_503' })
    response.end(JSON.stringify({ error: { message: 'temporarily unavailable', code: 'ServiceUnavailable' } }))
    return
  }
  if (payload.prompt === 'always limited') {
    alwaysLimitedCalls += 1
    response.writeHead(429, { 'content-type': 'application/json', 'retry-after': '0', 'x-request-id': 'req_409' })
    response.end(JSON.stringify({ error: { message: 'stay slow', code: 'RateLimitExceeded' } }))
    return
  }
  response.writeHead(200, { 'content-type': 'application/json' })
  response.end(JSON.stringify({ data: [{ b64_json: PNG.toString('base64') }], usage: {} }))
})
await new Promise(resolve => retryServer.listen(0, '127.0.0.1', resolve))
try {
  const ctx = {
    effect(run) { return run() },
    tools: { register() { return () => {} } },
    get(service) {
      if (service === 'credentials') return { resolve: async () => ({ value: SECRET, source: 'test' }) }
      if (service === 'attachments') {
        return {
          saveImage: async input => ({
            attachmentId: `sha256:${input.name}`,
            mediaType: input.mediaType,
            bytes: input.data.byteLength,
            width: 1,
            height: 1,
            name: input.name,
          }),
        }
      }
      return undefined
    },
  }
  const retryBaseURL = `http://127.0.0.1:${retryServer.address().port}/compatible-mode`
  const [generate] = createTools(ctx, {
    baseURL: retryBaseURL,
    outputDir: retryDirectory,
    rateLimitRetries: 2,
  })
  const retried = await generate.execute({ prompt: 'retry me' }, { signal: new AbortController().signal })
  assert.equal(rateLimitCalls, 2)
  assert.equal(retried.images.length, 1)

  await assert.rejects(
    generate.execute({ prompt: 'server error' }, { signal: new AbortController().signal }),
    error => {
      assert.match(error.message, /HTTP 503/)
      assert.match(error.message, /temporarily unavailable/)
      assert.match(error.message, /did not retry automatically/)
      return true
    },
  )
  assert.equal(serverErrorCalls, 1)

  const [limitedGenerate] = createTools(ctx, {
    baseURL: retryBaseURL,
    outputDir: retryDirectory,
    rateLimitRetries: 1,
  })
  await assert.rejects(
    limitedGenerate.execute({ prompt: 'always limited' }, { signal: new AbortController().signal }),
    error => {
      assert.match(error.message, /HTTP 429/)
      assert.match(error.message, /rate limit still active after 1 retry/)
      assert.match(error.message, /request ID: req_409/)
      return true
    },
  )
  assert.equal(alwaysLimitedCalls, 2)
} finally {
  await new Promise(resolve => retryServer.close(resolve))
  if (oldHomeForRetry === undefined) delete process.env.DSH_HOME
  else process.env.DSH_HOME = oldHomeForRetry
  rmSync(retryDirectory, { recursive: true, force: true })
  rmSync(retryHome, { recursive: true, force: true })
}

console.log('dsh-imaging-plugin smoke: ok')
