import { Capacitor, registerPlugin } from '@capacitor/core'
import type { AppState, ClockSample } from './domain'
import { scheduleKind } from './domain'

interface DayDataPlugin {
  load(): Promise<{ state?: string }>
  save(options: { state: string }): Promise<void>
  clear(): Promise<void>
  importBackup(): Promise<{ state?: string }>
  clock(): Promise<ClockSample>
  export(options: { state: string }): Promise<{ saved: boolean }>
}

const native = Capacitor.isNativePlatform()
const plugin = registerPlugin<DayDataPlugin>('DayData')
let database: Promise<IDBDatabase> | undefined

function openDatabase(): Promise<IDBDatabase> {
  if (!database) {
    database = new Promise((resolve, reject) => {
      const request = indexedDB.open('janday-local', 1)
      request.onupgradeneeded = () => request.result.createObjectStore('state')
      request.onerror = () => reject(request.error ?? new Error('Cannot open local storage'))
      request.onblocked = () => reject(new Error('Local storage is open in another version of JANDay'))
      request.onsuccess = () => {
        request.result.onversionchange = () => request.result.close()
        resolve(request.result)
      }
    })
    database.catch(() => { database = undefined })
  }
  return database
}

export async function loadState(): Promise<AppState | null> {
  let value: string | undefined
  if (native) {
    value = (await plugin.load()).state
  } else {
    const db = await openDatabase()
    value = await new Promise<string | undefined>((resolve, reject) => {
      const transaction = db.transaction('state', 'readonly')
      const request = transaction.objectStore('state').get('app')
      request.onsuccess = () => resolve(request.result as string | undefined)
      request.onerror = () => reject(request.error)
      transaction.onabort = () => reject(transaction.error)
    })
  }
  if (!value) return null
  const parsed = JSON.parse(value) as AppState
  if (parsed.version !== 1) throw new Error('This data was created by an unsupported version of JANDay')
  parsed.meetingName ??= 'Team meeting'
  let changed = false
  if (typeof parsed.diary !== 'string') {
    parsed.diary = ''
    changed = true
  }
  for (const template of Object.values(parsed.templates)) {
    template.customPresets ??= []
    for (const item of [...template.customPresets, ...template.blocks]) {
      const kind = scheduleKind(item.name, item.kind)
      if (item.kind !== kind) {
        item.kind = kind
        changed = true
      }
    }
  }
  if (changed) await saveState(parsed)
  return parsed
}

export async function saveState(state: AppState): Promise<void> {
  const value = JSON.stringify(state)
  if (native) return plugin.save({ state: value })
  const db = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction('state', 'readwrite')
    transaction.objectStore('state').put(value, 'app')
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })
}

export async function clock(): Promise<ClockSample> {
  if (native) return plugin.clock()
  return { wallMs: Date.now(), monoMs: performance.now(), bootId: `web-${performance.timeOrigin}` }
}

export async function exportState(state: AppState): Promise<boolean> {
  const value = JSON.stringify(state, null, 2)
  if (native) return (await plugin.export({ state: value })).saved
  const url = URL.createObjectURL(new Blob([value], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'janday-data.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}

export async function clearState(): Promise<void> {
  if (native) return plugin.clear()
  const db = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction('state', 'readwrite')
    transaction.objectStore('state').clear()
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })
}

export async function readNativeBackup(): Promise<string | undefined> {
  return (await plugin.importBackup()).state
}

export function isNative(): boolean { return native }

export function requestPersistentStorage(): void {
  if (!native && typeof navigator.storage?.persist === 'function') void navigator.storage.persist().catch(() => false)
}
