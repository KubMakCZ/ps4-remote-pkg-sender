const assert = require('node:assert/strict')
const fs = require('node:fs')
const http = require('node:http')
const path = require('node:path')
const test = require('node:test')
const vm = require('node:vm')
const babel = require('@babel/core')
const axios = require('axios')

function loadPlugin(file, dependencies) {
  const source = fs.readFileSync(path.join(__dirname, 'src', 'renderer', 'plugins', file), 'utf8')
  const compiled = babel.transformSync(source, {
    babelrc: false,
    configFile: false,
    presets: [['@babel/preset-env', { targets: { node: 'current' } }]]
  }).code
  const module = { exports: {} }
  vm.runInNewContext(compiled, {
    module,
    exports: module.exports,
    require: name => Object.hasOwn(dependencies, name) ? dependencies[name] : require(name),
    console: { log() {}, error: console.error }
  }, { filename: file })
}

test('PS4 requests preserve their JSON bodies and response handling', async t => {
  const requests = []
  const server = http.createServer((request, response) => {
    const chunks = []
    request.on('data', chunk => chunks.push(chunk))
    request.on('end', () => {
      requests.push({
        path: request.url,
        contentType: request.headers['content-type'],
        body: Buffer.concat(chunks).toString('utf8')
      })
      if (request.url === '/timeout') return
      if (request.url === '/server-error') {
        response.statusCode = 500
        response.setHeader('content-type', 'application/json')
        response.end(JSON.stringify({ error: 'Installation failed' }))
        return
      }
      if (request.url === '/client-error' || request.url === '/unavailable') {
        response.statusCode = request.url === '/client-error' ? 404 : 503
        response.setHeader('content-type', 'application/json')
        response.end(JSON.stringify({ error: 'Request failed' }))
        return
      }
      response.setHeader('content-type', 'text/plain')
      response.end("{status:'success', error_code:0x15}")
    })
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve())
  }))

  const messages = []
  const Vue = function Vue() {}
  const client = axios.create({ proxy: false })
  const store = {
    getters: {
      'app/getPS4IP': `127.0.0.1:${server.address().port}`,
      'app/getPS4Timeout': 2000
    }
  }
  loadPlugin('axios.js', { vue: Vue, axios: client })
  loadPlugin('ps4.js', {
    vue: Vue,
    './axios': client,
    './../store': store,
    'vuex-pathify': { get() {} },
    electron: { ipcRenderer: { send: (...args) => messages.push(args) } }
  })
  const ps4 = Vue.prototype.$ps4
  const pkgUrl = 'http://127.0.0.1:1234/example.pkg'

  const install = await ps4.install({ url: pkgUrl })
  assert.equal(install.data.error_code, 21)
  assert.equal(requests[0].path, '/api/install')
  assert.equal(requests[0].contentType, 'application/x-www-form-urlencoded')
  assert.deepEqual(JSON.parse(requests[0].body), { type: 'direct', packages: [pkgUrl] })

  await ps4.checkPS4()
  assert.equal(requests[1].path, '/api/is_exists')
  assert.deepEqual(JSON.parse(requests[1].body), { title_id: 'CUSA000000' })

  const rawBody = '{"task_id":123}'
  await ps4.request(`${ps4.getURL()}/raw`, rawBody)
  assert.equal(requests[2].body, rawBody)

  await assert.rejects(ps4.request(`${ps4.getURL()}/server-error`, {}), error => {
    assert.equal(error.response.status, 500)
    return true
  })
  assert.deepEqual(messages[0], ['main-error', 'Installation failed'])

  for (const [endpoint, status] of [['client-error', 404], ['unavailable', 503]]) {
    await assert.rejects(ps4.request(`${ps4.getURL()}/${endpoint}`, {}), error => {
      assert.ok(error.response, 'original HTTP response was lost')
      assert.equal(error.response.status, status)
      assert.equal(error.response.data.error, 'Request failed')
      return true
    })
  }

  await assert.rejects(ps4.request(`${ps4.getURL()}/timeout`, {}, { timeout: 50 }), error => {
    assert.equal(error.status, 4408)
    assert.equal(error.response.message, 'Timeout on Request')
    return true
  })
  assert.deepEqual(messages[1], ['main-error', 'Timeout on Request'])

  await assert.rejects(client.get('http://127.0.0.1/', {
    adapter: () => Promise.reject(new Error('Network Error'))
  }), error => {
    assert.equal(error.status, 4444)
    assert.equal(error.response.message, 'Playstation not available')
    return true
  })
})
