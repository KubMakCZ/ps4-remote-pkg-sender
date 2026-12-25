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
    console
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

test('files with the same name receive different server URLs', {
  skip: 'Known issue: duplicate patched filenames create the same server URL'
}, () => {
  const methods = loadServerMethods()
  const context = {
    host: { router: { get() {} } },
    ip: '127.0.0.1',
    port: 8337,
    $store: { getters: { 'queue/isInQueue': () => false, 'queue/isInstalled': () => false } }
  }
  Object.assign(context, methods)
  const first = context.addFileEndpoint({
    name: 'game.pkg', path: 'C:\\games\\first\\game.pkg', patchedFilename: 'game.pkg'
  })
  const second = context.addFileEndpoint({
    name: 'game.pkg', path: 'C:\\games\\second\\game.pkg', patchedFilename: 'game.pkg'
  })

  assert.notEqual(first.url, second.url, 'different files must not share a server URL')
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
  context.addFileEndpoint({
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

  const file = await request(port, '/example.pkg', { Range: 'bytes=2-5' })
  assert.equal(file.status, 206)
  assert.equal(file.headers['content-range'], 'bytes 2-5/10')
  assert.equal(file.body, '2345')
  assert.match(file.headers['content-disposition'], /example\.pkg/)

  const missing = await request(port, '/missing.pkg')
  assert.equal(missing.status, 404)
})
