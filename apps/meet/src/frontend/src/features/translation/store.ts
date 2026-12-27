import { proxy, subscribe } from 'valtio'

const KEY = 'openair_translate_to'

/** The language a person reads captions and messages in. Empty: as they were said or written. */
export const translationStore = proxy<{ to: string }>({
  to: (() => {
    try {
      return localStorage.getItem(KEY) ?? ''
    } catch {
      return ''
    }
  })(),
})

subscribe(translationStore, () => {
  try {
    localStorage.setItem(KEY, translationStore.to)
  } catch {
    // Without storage it is only forgotten
  }
})
