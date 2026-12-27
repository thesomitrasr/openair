import { useEffect } from 'react'
import { proxy, useSnapshot } from 'valtio'
import { useRoomData } from '@/features/rooms/livekit/hooks/useRoomData'
import { getLiveKitAuthHeaders } from '@/features/rooms/utils/getLiveKitAuthHeaders'
import { translationStore } from './store'
import { useAiInfo } from './useAiInfo'

// null: asked for, no answer yet or none at all. The original stays on screen then.
const known = proxy<Record<string, string | null>>({})
const keyOf = (to: string, text: string) => `${to} ${text}`
const MOST_AT_ONCE = 20
const LONGEST = 2000

const waiting: { to: string; text: string; token: string }[] = []

/** Everything asked for in one moment goes out together. */
const flush = async () => {
  const batch = waiting.splice(0, MOST_AT_ONCE)
  if (waiting.length) setTimeout(flush, 0)
  const groups = new Map<string, typeof batch>()
  for (const item of batch)
    groups.set(item.to, [...(groups.get(item.to) ?? []), item])
  for (const [to, items] of groups) {
    try {
      const answer = await fetch('/openair/translate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getLiveKitAuthHeaders(items[0].token),
        },
        body: JSON.stringify({ to, texts: items.map((i) => i.text) }),
      })
      if (!answer.ok) throw new Error(`${answer.status}`)
      const { texts } = (await answer.json()) as { texts: (string | null)[] }
      items.forEach((item, i) => {
        known[keyOf(to, item.text)] = texts[i]
      })
    } catch (error) {
      console.warn('No translation:', error)
    }
  }
}

/**
 * The texts in the language this person picked, in the same order. A text without a
 * translation yet is undefined.
 */
export const useTranslated = (
  texts: readonly string[],
  enabled = true
): (string | undefined)[] => {
  const { to } = useSnapshot(translationStore)
  const answers = useSnapshot(known)
  const token = useRoomData()?.livekit?.token
  const available = !!useAiInfo()?.translation
  const on = enabled && available && !!to && !!token
  const list = JSON.stringify(texts)

  useEffect(() => {
    if (!on) return
    for (const text of JSON.parse(list) as string[]) {
      const key = keyOf(to, text)
      if (!text || text.length > LONGEST || key in known) continue
      known[key] = null
      if (!waiting.length) setTimeout(flush, 30)
      waiting.push({ to, text, token: token! })
    }
  }, [on, to, token, list])

  return texts.map((text) =>
    on ? (answers[keyOf(to, text)] ?? undefined) : undefined
  )
}
