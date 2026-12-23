import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const root = new URL('../', import.meta.url)
const source = readFileSync(new URL('client.js', root), 'utf8')
const manifest = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'))

assert.equal(manifest.dsh.client.platform, 'web')
assert.equal(manifest.dsh.client.immediately, true)
assert.equal(manifest.exports['./client'], './client.js')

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
const addedLanguages = []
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
    getSnapshot() {
      return { active: 'en', locales: [{ id: 'en', label: 'English' }, { id: 'zh', label: '中文' }], revision: 0 }
    },
    addLanguage(input) {
      addedLanguages.push({ ...input })
      return () => {}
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
assert.deepEqual(addedLanguages, [{ id: 'pl', label: 'Polski', fallback: 'en' }])
assert.equal(dicts.size, 3)
assert.deepEqual([...dicts.keys()].sort(), ['en', 'pl', 'zh'])
const englishKeys = Object.keys(dicts.get('en')).sort()
for (const language of ['pl', 'zh']) {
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
