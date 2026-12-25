import { ipcMain, ipcRenderer } from 'electron'
import ElectronStore from 'electron-store'

const channel = 'vuex-storage'

export function createSharedStorage() {
    if (process.type === 'renderer') {
        const request = (operation, key, value) => {
            const result = ipcRenderer.sendSync(channel, operation, key, value)
            if (!result || !result.ok) {
                const error = new Error(result ? result.message : 'Storage process did not respond')
                if (result && result.code) error.code = result.code
                throw error
            }
            return result.value
        }

        return {
            get: key => request('get', key),
            set: (key, value) => request('set', key, value),
            delete: key => request('delete', key),
        }
    }

    const storage = new ElectronStore({ name: 'vuex' })
    ipcMain.on(channel, (event, operation, key, value) => {
        const allowed = operation === 'get' && (key === 'state' || key === 'test')
            || (operation === 'set' || operation === 'delete') && key === 'test'
        if (!allowed) {
            event.returnValue = { ok: false, message: 'Unsupported renderer storage operation' }
            return
        }

        try {
            event.returnValue = { ok: true, value: storage[operation](key, value) }
        } catch (error) {
            event.returnValue = { ok: false, message: error.message, code: error.code }
        }
    })
    return storage
}
