const assert = require('node:assert/strict')
const fs = require('node:fs')
const http = require('node:http')
const os = require('node:os')
const path = require('node:path')
const test = require('node:test')
const vm = require('node:vm')
const babel = require('@babel/core')

function loadServerMethods() {
  const component = fs.readFileSync(
    path.join(__dirname, 'src', 'renderer', 'pages', 'app', 'Server.vue'),
    'utf8'
  )
  const script = component.match(/<script>([\s\S]*?)<\/script>/)
  assert.ok(script, 'Server.vue must contain a script section')

  const compiled = babel.transformSync(script[1], {
    babelrc: false,
    configFile: false,
    presets: [['@babel/preset-env', { targets: { node: 'current' } }]]
  }).code
  const module = { exports: {} }
  const isolatedRequire = name => {
    if (name.startsWith('./components/')) return {}
    if (name === 'electron') return {}
    if (name === 'vuex-pathify') return { get: () => {}, sync: () => {} }
    if (name === '@njzy/ps4-pkg-info') return {}
    return require(name)
  }
  vm.runInNewContext(compiled, {
    module,
    exports: module.exports,
    require: isolatedRequire,
    console: { log() {}, warn: console.warn, error: console.error }
  }, { filename: 'Server.vue' })
  return module.exports.default.methods
}

function request(port, route, headers = {}) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path: route, headers }, response => {
      const chunks = []
      response.on('data', chunk => chunks.push(chunk))
      response.on('end', () => resolve({
        status: response.statusCode,
        headers: response.headers,
        body: Buffer.concat(chunks).toString('utf8')
      }))
      response.on('error', reject)
    }).on('error', reject)
  })
}

test('duplicate filenames keep distinct stable URLs and ambiguous old URLs fail safely', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pkg-sender-duplicates-'))
  const firstDir = path.join(directory, 'first')
  const secondDir = path.join(directory, 'second')
  fs.mkdirSync(firstDir)
  fs.mkdirSync(secondDir)
  const firstPath = path.join(firstDir, 'game.pkg')
  const secondPath = path.join(secondDir, 'game.pkg')
  fs.writeFileSync(firstPath, 'first package')
  fs.writeFileSync(secondPath, 'second package')
  t.after(() => {
    fs.unlinkSync(firstPath)
    fs.unlinkSync(secondPath)
    fs.rmdirSync(firstDir)
    fs.rmdirSync(secondDir)
    fs.rmdirSync(directory)
  })

  const methods = loadServerMethods()
  const first = { name: 'game.pkg', path: firstPath, patchedFilename: 'game.pkg' }
  const second = { name: 'game.pkg', path: secondPath, patchedFilename: 'game.pkg' }
  const queued = { ...second, status: 'in queue', url: 'http://127.0.0.1:0/game.pkg' }
  let servingFiles = []
  const context = {
    host: { app: null, server: null, router: null },
    ip: '127.0.0.1',
    port: '0',
    serverFiles: [first, second],
    draggedFiles: [],
    queueFiles: [queued],
    $store: {
      getters: {
        'queue/isInQueue': file => file.path === queued.path ? queued : undefined,
        'queue/isInstalled': () => false
      },
      dispatch(name, payload) {
        if (name === 'server/setServingFiles') servingFiles = payload
        if (name === 'queue/updateFileUrl') queued.url = payload.url
      }
    }
  }
  Object.assign(context, methods)
  context.fileImageCallbackResponse = (file, req, res) => res.send(`icon:${file.path}`)
  context.createServer()
  context.addRouterMiddleware()
  const server = await new Promise(resolve => {
    const listener = context.host.app.listen(0, '127.0.0.1', () => resolve(listener))
  })
  t.after(() => new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve())
  }))
  const port = server.address().port
  context.port = String(port)
  context.createPaths()

  const firstURL = servingFiles[0].url
  const secondURL = servingFiles[1].url
  assert.notEqual(firstURL, secondURL, 'different files must not share a server URL')
  assert.equal(queued.url, secondURL, 'a persisted queue entry uses the new URL')
  assert.equal((await request(port, new URL(firstURL).pathname)).body, 'first package')
  assert.equal((await request(port, new URL(secondURL).pathname)).body, 'second package')
  const range = await request(port, new URL(secondURL).pathname, { Range: 'bytes=0-5' })
  assert.equal(range.status, 206)
  assert.equal(range.body, 'second')
  assert.equal((await request(port, new URL(secondURL).pathname + '/icon0.png')).body, `icon:${secondPath}`)
  assert.equal((await request(port, '/game.pkg')).status, 409)
  assert.equal((await request(port, '/game.pkg/icon0.png')).status, 409)

  context.serverFiles = [second, first]
  context.createPaths()
  assert.equal(servingFiles[0].url, secondURL)
  assert.equal(servingFiles[1].url, firstURL)

  first.patchedFilename = 'prefixed/game.pkg'
  context.createPaths()
  assert.equal(servingFiles[1].url, firstURL, 'a filename prefix change must not invalidate the URL')
})

test('a legacy URL is blocked while the new URL serves the original file', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pkg-sender-legacy-'))
  const filePath = path.join(directory, 'game.pkg')
  fs.writeFileSync(filePath, 'original package')
  t.after(() => {
    fs.unlinkSync(filePath)
    fs.rmdirSync(directory)
  })
  let servingFiles = []
  const context = {
    host: { app: null, server: null, router: null },
    ip: '127.0.0.1',
    port: '0',
    serverFiles: [{ name: 'game.pkg', path: filePath, patchedFilename: 'game.pkg' }],
    draggedFiles: [],
    queueFiles: [],
    $store: {
      getters: { 'queue/isInQueue': () => false, 'queue/isInstalled': () => false },
      dispatch(name, payload) {
        if (name === 'server/setServingFiles') servingFiles = payload
      }
    }
  }
  Object.assign(context, loadServerMethods())
  context.createServer()
  context.addRouterMiddleware()
  const server = await new Promise(resolve => {
    const listener = context.host.app.listen(0, '127.0.0.1', () => resolve(listener))
  })
  t.after(() => new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve())
  }))
  context.port = String(server.address().port)
  context.createPaths()

  const legacy = await request(server.address().port, '/game.pkg')
  assert.equal(legacy.status, 410)
  const current = await request(server.address().port, new URL(servingFiles[0].url).pathname)
  assert.equal(current.status, 200)
  assert.equal(current.body, 'original package')
})

test('a saved legacy URL for a missing file cannot serve a different file', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pkg-sender-stale-'))
  const filePath = path.join(directory, 'game.pkg')
  fs.writeFileSync(filePath, 'different package')
  t.after(() => {
    fs.unlinkSync(filePath)
    fs.rmdirSync(directory)
  })
  const queued = { type: 'local', name: 'game.pkg', path: path.join(directory, 'missing', 'game.pkg') }
  const context = {
    host: { app: null, server: null, router: null },
    ip: '127.0.0.1',
    port: '0',
    serverFiles: [{ name: 'game.pkg', path: filePath, patchedFilename: 'game.pkg' }],
    draggedFiles: [],
    queueFiles: [queued],
    $store: {
      getters: { 'queue/isInQueue': () => false, 'queue/isInstalled': () => false },
      dispatch() {}
    }
  }
  Object.assign(context, loadServerMethods())
  context.createServer()
  context.addRouterMiddleware()
  const server = await new Promise(resolve => {
    const listener = context.host.app.listen(0, '127.0.0.1', () => resolve(listener))
  })
  t.after(() => new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve())
  }))
  context.port = String(server.address().port)
  queued.url = `http://127.0.0.1:${context.port}/game.pkg`
  context.createPaths()

  assert.equal((await request(server.address().port, '/game.pkg')).status, 409)

  queued.previousUrl = queued.url
  queued.url = `http://127.0.0.1:${context.port}/~rpsv2/new/game.pkg`
  context.createPaths()
  assert.equal((await request(server.address().port, '/game.pkg')).status, 409)
})

test('dragged files with the same name are served separately', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pkg-sender-dragged-'))
  const firstDir = path.join(directory, 'first')
  const secondDir = path.join(directory, 'second')
  fs.mkdirSync(firstDir)
  fs.mkdirSync(secondDir)
  const firstPath = path.join(firstDir, 'game.pkg')
  const secondPath = path.join(secondDir, 'game.pkg')
  fs.writeFileSync(firstPath, 'first')
  fs.writeFileSync(secondPath, 'second')
  t.after(() => {
    fs.unlinkSync(firstPath)
    fs.unlinkSync(secondPath)
    fs.rmdirSync(firstDir)
    fs.rmdirSync(secondDir)
    fs.rmdirSync(directory)
  })
  let dragged = []
  const context = {
    host: { app: null, server: null, router: null },
    ip: '127.0.0.1',
    port: '0',
    serverFiles: [],
    draggedFiles: [
      { name: 'game.pkg', path: firstPath, patchedFilename: 'game.pkg', type: 'dragged' },
      { name: 'game.pkg', path: secondPath, patchedFilename: 'game.pkg', type: 'dragged' }
    ],
    queueFiles: [],
    $store: {
      getters: { 'queue/isInQueue': () => false, 'queue/isInstalled': () => false },
      dispatch(name, payload) {
        if (name === 'server/setDraggedServingFiles') dragged = payload
      }
    }
  }
  Object.assign(context, loadServerMethods())
  context.createServer()
  context.addRouterMiddleware()
  const server = await new Promise(resolve => {
    const listener = context.host.app.listen(0, '127.0.0.1', () => resolve(listener))
  })
  t.after(() => new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve())
  }))
  context.port = String(server.address().port)
  context.createPaths()
  assert.notEqual(dragged[0].url, dragged[1].url)
  assert.equal((await request(server.address().port, new URL(dragged[0].url).pathname)).body, 'first')
  assert.equal((await request(server.address().port, new URL(dragged[1].url).pathname)).body, 'second')
  assert.equal((await request(server.address().port, '/dragged/game.pkg')).status, 409)
})

test('server exposes heartbeat and supports ranged PKG downloads', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pkg-sender-test-'))
  const filePath = path.join(directory, 'example.pkg')
  fs.writeFileSync(filePath, '0123456789')
  t.after(() => {
    fs.unlinkSync(filePath)
    fs.rmdirSync(directory)
  })

  const methods = loadServerMethods()
  const context = {
    host: { app: null, server: null, router: null },
    ip: '127.0.0.1',
    port: '0',
    $store: {
      dispatch() {},
      getters: {
        'queue/isInQueue': () => false,
        'queue/isInstalled': () => false
      }
    }
  }
  Object.assign(context, methods)
  context.createServer()
  context.addCORSHandler()
  context.addRouterMiddleware()
  context.addHearthbeatEndpoint()
  const served = context.addFileEndpoint({
    path: filePath,
    name: 'example.pkg',
    patchedFilename: 'example.pkg'
  })

  const server = await new Promise(resolve => {
    const listener = context.host.app.listen(0, '127.0.0.1', () => resolve(listener))
  })
  t.after(() => new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve())
  }))
  const port = server.address().port

  const heartbeat = await request(port, '/hb')
  assert.equal(heartbeat.status, 200)
  assert.equal(heartbeat.headers['access-control-allow-origin'], '*')
  assert.equal(JSON.parse(heartbeat.body).message, 'Congratz. Hearthbeat is working')

  const file = await request(port, new URL(served.url).pathname, { Range: 'bytes=2-5' })
  assert.equal(file.status, 206)
  assert.equal(file.headers['content-range'], 'bytes 2-5/10')
  assert.equal(file.body, '2345')
  assert.match(file.headers['content-disposition'], /example\.pkg/)

  const missing = await request(port, '/missing.pkg')
  assert.equal(missing.status, 404)
})
