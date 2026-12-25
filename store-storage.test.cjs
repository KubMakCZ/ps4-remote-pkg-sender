const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const test = require('node:test')
const vm = require('node:vm')
const babel = require('@babel/core')
const Conf = require('conf')

function loadStorage(type, electron, ElectronStore) {
  const source = fs.readFileSync(
    path.join(__dirname, 'src', 'renderer', 'store', 'storage.js'),
    'utf8'
  )
  const compiled = babel.transformSync(source, {
    babelrc: false,
    configFile: false,
    presets: [['@babel/preset-env', { targets: { node: 'current' } }]]
  }).code
  const module = { exports: {} }
  vm.runInNewContext(compiled, {
    module,
    exports: module.exports,
    process: { type },
    require: name => {
      if (name === 'electron') return electron
      if (name === 'electron-store') return ElectronStore
      return require(name)
    }
  }, { filename: 'storage.js' })
  return module.exports.createSharedStorage()
}

test('renderer storage operations run through one main-process store', t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pkg-sender-storage-'))
  const configPath = path.join(directory, 'vuex.json')
  t.after(() => {
    if (fs.existsSync(configPath)) fs.unlinkSync(configPath)
    fs.rmdirSync(directory)
  })

  let handler
  let constructed = 0
  let failing = false
  const electron = {
    ipcMain: {
      on(channel, callback) {
        assert.equal(channel, 'vuex-storage')
        handler = callback
      }
    },
    ipcRenderer: {
      sendSync(channel, ...args) {
        assert.equal(channel, 'vuex-storage')
        const event = {}
        handler(event, ...args)
        return event.returnValue
      }
    }
  }
  class TestStore {
    constructor(options) {
      assert.equal(options.name, 'vuex')
      constructed++
      this.store = new Conf({ cwd: directory, configName: 'vuex' })
    }
    get(key) {
      if (failing) {
        const error = new Error('Storage access denied')
        error.code = 'EPERM'
        throw error
      }
      return this.store.get(key)
    }
    set(key, value) { this.store.set(key, value) }
    delete(key) { this.store.delete(key) }
  }

  const main = loadStorage('browser', electron, TestStore)
  main.set('state', { app: { ps4: { ip: '192.0.2.1' } }, queue: ['test.pkg'] })
  const first = loadStorage('renderer', electron, TestStore)
  const second = loadStorage('renderer', electron, TestStore)
  assert.equal(constructed, 1)
  assert.deepEqual(first.get('state'), main.get('state'))
  assert.deepEqual(second.get('state'), main.get('state'))

  first.set('test', 'test')
  assert.equal(first.get('test'), 'test')
  first.delete('test')
  assert.equal(first.get('test'), undefined)
  assert.equal(second.get('state').queue[0], 'test.pkg')
  assert.throws(() => first.set('state', {}), /Unsupported renderer storage operation/)

  failing = true
  assert.throws(() => second.get('state'), error => {
    assert.equal(error.message, 'Storage access denied')
    assert.equal(error.code, 'EPERM')
    return true
  })
})
