import { make } from 'vuex-pathify'

function fileKey(file){
    const key = file && (file.path || file.url)
    if(typeof key !== 'string' || !key.trim())
        throw new Error('Queue item requires a path or URL')
    return key
}

function matchesKey(file, key){
    return file && (file.path || file.url) === key
}

function findFile(files, file){
    const key = file && (file.path || file.url)
    if(typeof key !== 'string' || !key.trim()){
        console.warn('Cannot identify queue item without a path or URL', file)
        return
    }
    return files.find( x => matchesKey(x, key))
}

export const state = {
    queue: [],
    tasks: [],
    installed: [],
    logs: [],
}


// make all mutations
export const mutations = {
    ...make.mutations(state),

    resetAll(state){
        state.queue = []
        state.tasks = []
        state.installed = []
        state.logs  = []
    },

    toQueue(state, file){
        state.queue.push(file)
    },

    removeQueue(state, file){
        const key = fileKey(file)
        state.queue = state.queue.filter( x => !matchesKey(x, key))
    },

    toInstalled(state, file){
        state.installed.push(file)
    },

    status(state, { file, status }){
        const key = fileKey(file)
        let i = state.queue.findIndex( x => matchesKey(x, key))
        if(i == -1) throw new Error('Queue item not found: ' + key)
        state.queue[i].status = status
    },

    task(state, { file, id }){
        const key = fileKey(file)
        let i = state.queue.findIndex( x => matchesKey(x, key))
        if(i == -1) throw new Error('Queue item not found: ' + key)
        state.queue[i].task = id
        if(id === '') delete state.queue[i].previousUrl
    },

    updateFileUrl(state, { file, url, image }){
        const key = fileKey(file)
        const item = state.queue.find( x => matchesKey(x, key))
        if(!item){
            console.warn('Cannot update URL for removed queue item: ' + key)
            return
        }
        if(item.task && item.url && item.url !== url && !item.previousUrl)
            item.previousUrl = item.url
        item.url = url
        item.image = image
    },

    addLog(state, log){
        state.logs.unshift(log)
    },

    addTask(state, task){
        state.tasks.push(task)
    },
}

// actions
export const actions = {
    ...make.actions(state),

    resetAll({ commit }){
        commit('resetAll')
    },

    addToQueue({ commit }, file){
        commit('toQueue', file)
    },

    removeFromQueue({ commit }, file){
        commit('removeQueue', file)
    },

    installed({ commit, state }, file){
        const key = fileKey(file)
        let i = state.installed.findIndex( x => matchesKey(x, key))
        console.log(file.name + ' installed. lets check file at pos '+ i)

        // file not installed yet
        if(i == -1){
          commit('toInstalled', file)
          // commit('installed', [...state.installed, file])
        }
        // file exists in installed
        else {
          console.log(file.name + ' is already installed')
          state.installed[i].status = 'installed +'
        }
    },

    status({ commit }, data){
        commit('status', data)
    },

    task({ commit }, data){
        commit('task', data)
    },

    updateFileUrl({ commit }, data){
        commit('updateFileUrl', data)
    },

    addLog({ commit }, log){
        commit('addLog', log)
    },

    addTask({ commit }, task){
        commit('addTask', task)
    },

    // addFiles({ commit, dispatch, state}, payload){
    //     commit('addFiles', payload)
    // }
}

// getters
export const getters = {
  // make all getters (optional)
  ...make.getters(state),

  isInQueue: (state) => (file) => {
    return findFile(state.queue, file)
  },

  isInQueueUnique: (state) => (file) => {
    return findFile(state.queue, file)
  },

  isInstalled: (state) => (file) => {
    return findFile(state.installed, file)
  }

  // overwrite default `items` getter
  // allFiles: state => {
  //     return state.images
  // },
}
