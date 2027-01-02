import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const root = new URL('../', import.meta.url)
const source = readFileSync(new URL('client.js', root), 'utf8')
const manifest = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'))

assert.equal(manifest.dsh.client.platform, 'web')
assert.equal(manifest.dsh.client.immediately, true)
assert.equal(manifest.exports['./client'], './client.js')
assert.match(source, /dsh-imaging-open/)
assert.match(source, /dsh-imaging-thumbs/)
assert.match(source, /dsh-imaging-viewer-backdrop/)
assert.match(source, /dsh-imaging-delete/)
assert.match(source, /history\/delete/)
assert.match(source, /history\/unhide/)
assert.match(source, /Load more/)
assert.match(source, /Local image storage: \{size\} \(\{count\} files\)/)
assert.match(source, /Search prompts…/)
assert.match(source, /All types/)
assert.match(source, /All providers/)
assert.match(source, /Clear filters/)
assert.match(source, /query,/)
assert.match(source, /Copy image/)
assert.match(source, /Show in folder/)
assert.match(source, /Download original/)
assert.match(source, /history\/reveal/)
assert.match(source, /dsh-imaging-kind-category/)
assert.match(source, /dsh-imaging-type-option/)
assert.match(source, /dsh-imaging-create-accent/)
assert.match(source, /dsh-imaging-edit-accent/)
assert.match(source, /\.dsh-imaging-thumbs\{[^}]*padding:8px 10px 10px/)
assert.match(source, /dsh-imaging-viewer-error/)
assert.match(source, /dsh-imaging-sr-only/)
assert.match(source, /dsh-imaging-button-check/)
assert.match(source, /\.dsh-imaging-media img\{[^}]*object-fit:contain/)
assert.match(source, /\.dsh-imaging-thumb img\{[^}]*object-fit:contain/)
assert.match(source, /\.dsh-imaging-edit-source-option img\{[^}]*object-fit:contain/)
assert.doesNotMatch(source, /object-fit:cover/)
assert.match(source, /dsh-imaging-compare-grid/)
assert.match(source, /dsh-imaging-edit-source-option/)
assert.match(source, /Compare variants/)
assert.match(source, /Back to single view/)
assert.match(source, /Source image/)
assert.match(source, /onEdit\(entry, selectedEditIndex\)/)
assert.match(source, /imageIndex, prompt: editPrompt\.trim\(\)/)
assert.match(source, /copiedPromptId === entry\.id/)
assert.match(source, /promptLiveMessage/)
assert.match(source, /onCopy\(entry\)/)
assert.doesNotMatch(source, /setNotice\(\{ tone: 'success', text: t\('Prompt copied\.'\) \}\)/)
assert.doesNotMatch(source, /dsh-imaging-viewer-status/)
assert.doesNotMatch(source, /target: '_blank'/)
assert.doesNotMatch(source, /h\('a', \{ href: imageUrl/)

let definition
const sandbox = {
  window: {
    __ModuleLoader__: {
      load(value) {
        definition = value
      },
    },
  },
}
vm.runInNewContext(source, sandbox, { filename: 'client.js' })
assert.ok(definition, 'client bundle called the module loader')
assert.equal(definition.id, 'dsh-imaging-plugin')
assert.equal(typeof definition.factory, 'function')

const required = []
const fakeReact = {
  createElement() { return null },
  Fragment: Symbol('Fragment'),
  useCallback(fn) { return fn },
  useEffect() {},
  useState(initial) { return [typeof initial === 'function' ? initial() : initial, () => {}] },
}
const clientModule = definition.factory(name => {
  required.push(name)
  if (name !== 'react') throw new Error(`Unexpected client runtime import: ${name}`)
  return fakeReact
})
assert.deepEqual(required, ['react'])
assert.deepEqual(Array.from(clientModule.inject), ['locale', 'slots'])
assert.equal(typeof clientModule.apply, 'function')

const dicts = new Map()
const registrations = []
const disposers = []
const ctx = {
  effect(fn, label) {
    const dispose = fn()
    assert.equal(typeof dispose, 'function', `effect ${label} returned a disposer`)
    disposers.push(dispose)
    return dispose
  },
  locale: {
    register(namespace, language, dictionary) {
      assert.equal(namespace, 'dsh-imaging')
      assert.equal(dicts.has(language), false)
      dicts.set(language, dictionary)
      return () => {}
    },
    bind(namespace) {
      assert.equal(namespace, 'dsh-imaging')
      return (key, params) => params
        ? key.replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? ''))
        : key
    },
  },
  slots: {
    inject(name, callback) {
      const dispose = callback()
      assert.equal(typeof dispose, 'function')
      return dispose
    },
    register(options, component) {
      assert.equal(typeof component, 'function')
      registrations.push({ options, component })
      return () => {}
    },
  },
}

clientModule.apply(ctx)
assert.equal(dicts.size, 2)
assert.deepEqual([...dicts.keys()].sort(), ['en', 'zh'])
const englishKeys = Object.keys(dicts.get('en')).sort()
for (const language of ['zh']) {
  assert.deepEqual(Object.keys(dicts.get(language)).sort(), englishKeys, `${language} dictionary keys match English`)
}
for (const key of new Set([...source.matchAll(/\bt\('([^']+)'/g)].map(match => match[1]))) {
  assert.ok(Object.hasOwn(dicts.get('en'), key), `translation missing for: ${key}`)
}

assert.deepEqual(
  registrations.map(item => `${item.options.name}:${item.options.key ?? item.options.id}`).sort(),
  [
    'main:imaging',
    'plugins.bundle.config:dsh-imaging-plugin',
    'sidebar.panellist:imaging',
  ],
)
const panel = registrations.find(item => item.options.name === 'main')
const configPage = registrations.find(item => item.options.name === 'plugins.bundle.config')
const icon = registrations.find(item => item.options.name === 'sidebar.panellist')
assert.equal(typeof panel.options.inject, 'function')
assert.equal(typeof configPage.options.inject, 'function')
assert.equal(panel.options.locale, 'dsh-imaging')
assert.equal(configPage.options.locale, 'dsh-imaging')
assert.equal(icon.options.locale, 'dsh-imaging')
assert.equal(typeof icon.options.label, 'function')

const injected = panel.options.inject()
assert.equal(typeof injected.call, 'function')
assert.deepEqual(Object.keys(injected), ['call'])

console.log('dsh-imaging-plugin client smoke: ok')
