const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')
const vm = require('node:vm')
const babel = require('@babel/core')

function loadModule(filename, vueComponent = false, globals = {}) {
  const contents = fs.readFileSync(path.join(__dirname, filename), 'utf8')
  const source = vueComponent ? contents.match(/<script>([\s\S]*?)<\/script>/)[1] : contents
  const compiled = babel.transformSync(source, {
    babelrc: false,
    configFile: false,
    presets: [['@babel/preset-env', { targets: { node: 'current' } }]]
  }).code
  const module = { exports: {} }
  vm.runInNewContext(compiled, {
    module,
    exports: module.exports,
    require: name => {
      if (name === 'vuex-pathify') {
        return { get() {}, sync() {}, make: { mutations: () => ({}), actions: () => ({}), getters: () => ({}) } }
      }
      if (name === './../../plugins/fs.js') return {}
      return require(name)
    },
    console: { log() {}, warn() {}, error: console.error },
    ...globals
  }, { filename })
  return module.exports
}

const methods = loadModule(path.join('src', 'renderer', 'pages', 'Index.vue'), true).default.methods
const queue = loadModule(path.join('src', 'renderer', 'store', 'modules', 'queue.js'))

function createContext(files, ps4) {
  const state = { queue: files, tasks: [], installed: [], logs: [] }
  const messages = []
  const logs = []
  const context = {
    queueFiles: state.queue,
    queueScanner: true,
    isPS5: false,
    getPS4TargetApp: 'rpi',
    notify: false,
    $ps4: ps4,
    $message: message => messages.push(message),
    $root: { track() {}, sendPS4: entry => logs.push(entry) },
    $store: {
      getters: { 'server/findFile': () => null },
      dispatch(name, payload) {
        const action = name.replace(/^queue\//, '')
        return queue.actions[action]({
          state,
          commit: (mutation, value) => queue.mutations[mutation](state, value)
        }, payload)
      }
    }
  }
  Object.assign(context, methods)
  context.clearInterval = () => {}
  context.startInterval = () => {}
  return { context, state, messages, logs }
}

function file(name, status = 'in queue') {
  return { name, path: name, url: `http://example.test/${name}`, status, logs: [] }
}

test('queue updates and removes only the file with the matching path', () => {
  const first = { ...file('game.pkg'), path: 'C:\\games\\first\\game.pkg' }
  const second = { ...file('game.pkg'), path: 'C:\\games\\second\\game.pkg' }
  const { context, state } = createContext([first, second], {})

  context.setTask(second, 42)
  context.setStatus(second, 'installing')
  assert.equal(first.task, undefined)
  assert.equal(first.status, 'in queue')
  assert.equal(second.task, 42)
  assert.equal(second.status, 'installing')

  context.$store.dispatch('queue/removeFromQueue', second)
  assert.equal(state.queue.length, 1)
  assert.equal(state.queue[0], first)
})

test('updating a queued URL changes only the matching file', () => {
  const first = { ...file('game.pkg'), path: 'C:\\games\\first\\game.pkg' }
  const second = { ...file('game.pkg'), path: 'C:\\games\\second\\game.pkg' }
  const { context } = createContext([first, second], {})
  const originalURL = first.url

  assert.equal(typeof queue.actions.updateFileUrl, 'function')
  context.$store.dispatch('queue/updateFileUrl', {
    file: second, url: 'http://example.test/unique/game.pkg', image: 'http://example.test/unique/icon'
  })

  assert.equal(first.url, originalURL)
  assert.equal(second.url, 'http://example.test/unique/game.pkg')
  assert.equal(second.image, 'http://example.test/unique/icon')
  assert.equal(second.status, 'in queue')
})

test('updating an active task remembers its original URL until the task finishes', () => {
  const first = { ...file('game.pkg', 'installing'), task: 42 }
  const oldURL = first.url
  const { context } = createContext([first], {})

  context.$store.dispatch('queue/updateFileUrl', { file: first, url: 'http://example.test/new/game.pkg' })
  context.$store.dispatch('queue/updateFileUrl', { file: first, url: 'http://example.test/newer/game.pkg' })
  assert.equal(first.previousUrl, oldURL)
  context.setTask(first, '')
  assert.equal(first.previousUrl, undefined)
})

test('installed packages with the same name retain their distinct paths', () => {
  const first = { ...file('game.pkg'), path: 'C:\\games\\first\\game.pkg' }
  const second = { ...file('game.pkg'), path: 'C:\\games\\second\\game.pkg' }
  const { context, state } = createContext([first, second], {})

  context.$store.dispatch('queue/installed', first)
  context.$store.dispatch('queue/installed', second)
  assert.equal(state.installed.length, 2)
  assert.equal(state.installed[0], first)
  assert.equal(state.installed[1], second)
  assert.equal(queue.getters.isInstalled(state)(second), second)
})

test('URL-only queue entries are distinguished by URL', () => {
  const first = { ...file('game.pkg'), path: undefined, url: 'http://example.test/first/game.pkg' }
  const second = { ...file('game.pkg'), path: undefined, url: 'http://example.test/second/game.pkg' }
  const { context, state } = createContext([first, second], {})

  assert.equal(queue.getters.isInQueue(state)(second), second)
  context.setTask(second, 42)
  assert.equal(first.task, undefined)
  assert.equal(second.task, 42)
  context.$store.dispatch('queue/removeFromQueue', second)
  assert.equal(state.queue.length, 1)
  assert.equal(state.queue[0], first)
})

test('a queue item without a path or URL cannot remove another item by name', () => {
  const first = file('game.pkg')
  const unidentified = { ...file('game.pkg'), path: undefined, url: undefined }
  const { context, state } = createContext([first], {})

  assert.throws(() => context.$store.dispatch('queue/removeFromQueue', unidentified), /path or URL/i)
  assert.throws(() => context.setStatus(unidentified, 'installing'), /path or URL/i)
  assert.throws(() => context.setTask(unidentified, 42), /path or URL/i)
  assert.equal(state.queue.length, 1)
  assert.equal(state.queue[0], first)
  assert.equal(first.status, 'in queue')
})

test('looking up a remote item without a URL does not prevent rendering the list', () => {
  const first = file('game.pkg')
  const unidentified = { ...file('game.pkg'), path: undefined, url: undefined }
  const { state } = createContext([first], {})

  assert.equal(queue.getters.isInQueue(state)(unidentified), undefined)
})

test('files with the same name maintain independent progress polling', () => {
  const active = new Set()
  let nextId = 0
  const index = loadModule(path.join('src', 'renderer', 'pages', 'Index.vue'), true, {
    setInterval() {
      active.add(++nextId)
      return nextId
    },
    clearInterval(id) { active.delete(id) }
  }).default.methods
  const first = { ...file('game.pkg'), path: 'C:\\first\\game.pkg', patchedFilename: 'game.pkg' }
  const second = { ...file('game.pkg'), path: 'C:\\second\\game.pkg', patchedFilename: 'game.pkg' }
  const context = { ints: {}, updateInterval: 1000, ...index }

  context.startInterval(first)
  context.startInterval(second)
  assert.equal(active.size, 2)
  context.clearInterval(first)
  assert.equal(active.size, 1)
  assert.equal(context.haveInterval(first), false)
  assert.equal(context.haveInterval(second), 2)
})

test('resetting the queue stops progress polling for all files', async () => {
  const active = new Set()
  let nextId = 0
  const index = loadModule(path.join('src', 'renderer', 'pages', 'Index.vue'), true, {
    setInterval() {
      active.add(++nextId)
      return nextId
    },
    clearInterval(id) { active.delete(id) }
  }).default.methods
  const context = {
    ints: [], updateInterval: 1000, servingFiles: [], draggedServingFiles: [],
    $confirm: async () => {},
    $store: { dispatch() {} },
    $root: { track() {} },
    $message() {},
    ...index
  }
  const first = { ...file('game.pkg'), path: 'C:\\first\\game.pkg', patchedFilename: 'game.pkg' }
  const second = { ...file('game.pkg'), path: 'C:\\second\\game.pkg', patchedFilename: 'game.pkg' }
  context.startInterval(first)
  context.startInterval(second)
  context.resetAll()
  await new Promise(resolve => setImmediate(resolve))

  assert.equal(active.size, 0)
})

test('a queued local file uses its current server URL, not a stale saved URL', async () => {
  const first = { ...file('game.pkg'), type: 'local', url: 'http://example.test/old/game.pkg' }
  const currentURL = 'http://example.test/new/game.pkg'
  let sent
  const { context } = createContext([first], {
    install: async item => {
      sent = item.url
      return { data: { status: 'success', task_id: 1 } }
    }
  })
  context.$store.getters['server/findFile'] = () => ({ ...first, url: currentURL })

  await context.handleQueueScannerNextItem()
  assert.equal(sent, currentURL)
})

test('GoldHEN receives the current server URL and icon URL', async () => {
  const first = {
    ...file('game.pkg'), type: 'local', url: 'http://example.test/old/game.pkg',
    image: 'http://example.test/old/icon0.png'
  }
  const currentURL = 'http://example.test/new/game.pkg'
  let sent
  const { context } = createContext([first], {})
  context.getPS4TargetApp = 'goldhen'
  context.$store.getters['server/findFile'] = () => ({
    ...first, url: currentURL, image: currentURL + '/icon0.png'
  })
  context.$ps4_goldhen = { install: async item => { sent = item; return {} } }

  await context.start(first)
  assert.equal(sent.url, currentURL)
  assert.equal(sent.image, currentURL + '/icon0.png')
})

test('a queued local file missing from the server is not sent using a stale URL', async () => {
  const first = { ...file('game.pkg'), type: 'local' }
  let sent = 0
  const { context, messages } = createContext([first], {
    install: async () => {
      sent++
      return { data: { status: 'success', task_id: 1 } }
    }
  })

  await context.handleQueueScannerNextItem()
  assert.equal(sent, 0)
  assert.equal(first.status, 'in queue')
  assert.ok(messages.some(message => message.type === 'error'))
})

test('a migrated legacy task cannot be resumed via the resume button or start', async () => {
  const first = {
    ...file('game.pkg', 'pause'),
    type: 'local',
    task: 42,
    previousUrl: 'http://example.test/game.pkg',
    url: 'http://example.test/~rpsv2/id/game.pkg'
  }
  let resumed = 0
  const { context, messages } = createContext([first], {
    resume: async () => {
      resumed++
      return { data: { status: 'success' } }
    }
  })
  context.$store.getters['server/findFile'] = () => first

  context.resume(first)
  await context.start(first)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(resumed, 0)
  assert.ok(messages.some(message => message.type === 'error'))
  assert.equal(first.status, 'pause')
})

test('a legacy task awaiting migration cannot be resumed', async () => {
  const first = { ...file('game.pkg', 'pause'), type: 'local', task: 42 }
  let resumed = 0
  const { context, messages } = createContext([first], {
    resume: async () => {
      resumed++
      return { data: { status: 'success' } }
    }
  })

  context.resume(first)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(resumed, 0)
  assert.ok(messages.some(message => message.type === 'error'))
})

test('a task using a current server URL can still be resumed', async () => {
  const first = {
    ...file('game.pkg', 'pause'), type: 'local', task: 42,
    url: 'http://example.test/~rpsv2/id/game.pkg'
  }
  let resumed = 0
  const { context } = createContext([first], {
    resume: async () => {
      resumed++
      return { data: { status: 'success' } }
    }
  })
  context.resume(first)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(resumed, 1)
  assert.equal(first.status, 'installing')
})

test('a direct remote URL can still be resumed', async () => {
  const first = { ...file('game.pkg', 'pause'), type: 'remote', task: 42 }
  let resumed = 0
  const { context } = createContext([first], {
    resume: async () => {
      resumed++
      return { data: { status: 'success' } }
    }
  })

  context.resume(first)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(resumed, 1)
  assert.equal(first.status, 'installing')
})

test('served files remain available if their source list changes', () => {
  const server = loadModule(path.join('src', 'renderer', 'store', 'modules', 'server.js'))
  const first = { ...file('game.pkg'), type: 'dragged' }
  const second = { ...first, type: 'local' }
  const state = { servingFiles: [second], draggedServingFiles: [first] }
  assert.equal(server.getters.findFile(state)({ ...first, type: 'local' }), second)
  assert.equal(server.getters.findFile({ ...state, servingFiles: [] })(second), first)
  assert.equal(server.getters.findFile({ ...state, draggedServingFiles: [] })(first), second)
})

test('PS4 scanner selects the first waiting item and ignores finished items', async () => {
  const finished = file('finished.pkg', 'finish')
  const first = file('first.pkg')
  const second = file('second.pkg')
  const sent = []
  const { context, state } = createContext([finished, first, second], {
    install: async item => {
      sent.push(item.name)
      return { data: { status: 'success', task_id: 11 } }
    }
  })

  await context.handleQueueScannerNextItem()
  assert.deepEqual(sent, ['first.pkg'])
  assert.equal(first.status, 'installing')
  assert.equal(first.task, 11)
  assert.equal(second.status, 'in queue')
  assert.equal(state.tasks.length, 1)
})

test('empty scanner does not start an installation', async () => {
  const { context, messages } = createContext([file('finished.pkg', 'finish')], {
    install: () => assert.fail('No package should be sent')
  })

  await context.handleQueueScannerNextItem()
  assert.match(messages[0].message, /no items/i)
})

test('finishing a PS4 task records it and starts the next waiting item', async () => {
  const first = file('first.pkg')
  const second = file('second.pkg')
  const sent = []
  const { context, state } = createContext([first, second], {
    install: async item => {
      sent.push(item.name)
      return { data: { status: 'success', task_id: sent.length } }
    },
    getTask: async () => ({
      data: { status: 'success', length: 100, transferred: 100, rest_sec_total: 0 }
    })
  })

  await context.handleQueueScannerNextItem()
  context.info(first)
  await new Promise(resolve => setImmediate(resolve))

  assert.equal(first.status, 'finish')
  assert.equal(first.percentage, 100)
  assert.equal(state.installed[0], first)
  assert.deepEqual(sent, ['first.pkg', 'second.pkg'])
  assert.equal(second.status, 'installing')
})

test('finishing a task does not start the next item when the scanner is disabled', async () => {
  const first = file('first.pkg', 'installing')
  const second = file('second.pkg')
  const { context, state } = createContext([first, second], {
    install: () => assert.fail('Scanner is disabled'),
    getTask: async () => ({
      data: { status: 'success', length: 100, transferred: 100, rest_sec_total: 0 }
    })
  })
  context.queueScanner = false

  context.info(first)
  await new Promise(resolve => setImmediate(resolve))

  assert.equal(first.status, 'finish')
  assert.equal(state.installed[0], first)
  assert.equal(second.status, 'in queue')
})

test('an install request error does not mark the item installed or send the next one', async () => {
  const first = file('first.pkg')
  const second = file('second.pkg')
  const sent = []
  const { context, state, logs } = createContext([first, second], {
    install: async item => {
      sent.push(item.name)
      throw new Error('Connection failed')
    }
  })

  await context.handleQueueScannerNextItem()
  assert.deepEqual(sent, ['first.pkg'])
  assert.equal(state.installed.length, 0)
  assert.equal(second.status, 'in queue')
  assert.ok(logs.some(entry => entry.msg === 'Install error' && entry.type === 'error'))
})

test('HTTP installation failures preserve the error and do not retry or advance the queue', async () => {
  for (const status of [404, 503]) {
    const first = file('first.pkg')
    const second = file('second.pkg')
    const error = new Error(`HTTP ${status}`)
    error.response = { status }
    const sent = []
    const { context, state, logs } = createContext([first, second], {
      install: async item => {
        sent.push(item.name)
        throw error
      }
    })

    await context.handleQueueScannerNextItem()
    assert.deepEqual(sent, ['first.pkg'])
    assert.equal(state.installed.length, 0)
    assert.equal(second.status, 'in queue')
    assert.ok(logs.some(entry => entry.msg === 'Install error' && entry.data === error))
  }
})

test('an unfinished transfer with zero remaining time stays in progress', async () => {
  const first = file('first.pkg', 'installing')
  const second = file('second.pkg')
  const sent = []
  const { context, state } = createContext([first, second], {
    install: async item => {
      sent.push(item.name)
      return { data: { status: 'success', task_id: 2 } }
    },
    getTask: async () => ({
      data: { status: 'success', length: 100, transferred: 50, rest_sec_total: 0 }
    })
  })

  context.info(first)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(first.status, 'installing')
  assert.equal(state.installed.length, 0)
  assert.deepEqual(sent, [])
})

test('a nearly finished transfer does not finish when rounded to 100 percent', async () => {
  const first = file('first.pkg', 'installing')
  const { context, state } = createContext([first], {
    getTask: async () => ({
      data: { status: 'success', length: 1000, transferred: 999, rest_sec_total: 1 }
    })
  })

  context.info(first)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(first.status, 'installing')
  assert.equal(first.percentage, 99)
  assert.equal(state.installed.length, 0)
})

test('a task with no transfer length remains active during preparation', async () => {
  for (const preparingPercent of [50, 100]) {
    const first = file('first.pkg', 'installing')
    const { context, state } = createContext([first], {
      getTask: async () => ({
        data: {
          status: 'success',
          length: 0,
          transferred: 0,
          preparing_percent: preparingPercent,
          local_copy_percent: 0
        }
      })
    })

    context.info(first)
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(first.status, 'installing')
    assert.equal(state.installed.length, 0)
  }
})

test('invalid task progress is reported instead of marking the transfer complete', async () => {
  for (const [length, transferred] of [['unknown', 50], [0, 50]]) {
    const first = file('first.pkg', 'installing')
    const { context, state, logs } = createContext([first], {
      getTask: async () => ({
        data: { status: 'success', length, transferred, rest_sec_total: 0 }
      })
    })

    context.info(first)
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(first.status, 'installing')
    assert.equal(state.installed.length, 0)
    assert.ok(logs.some(entry => entry.type === 'error'))
  }
})
