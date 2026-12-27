import { useEffect, useRef } from 'react'
import { useRoomContext } from '@livekit/components-react'
import { useSubtitles } from '@/features/subtitle/hooks/useSubtitles'
import { useRaiseHand } from '@/features/rooms/api/updateRaiseHand'
import { allowOpenAirEntry } from './entry'
import { setCurrentRoom } from './tools'

/** Shows nothing. Tells the OpenAir tools which meeting is open. */
export const OpenAirRoomTools = () => {
  const room = useRoomContext()
  const { raiseHand } = useRaiseHand()
  const { areSubtitlesOpen, toggleSubtitles } = useSubtitles()
  const latest = useRef({ raiseHand, areSubtitlesOpen, toggleSubtitles })
  latest.current = { raiseHand, areSubtitlesOpen, toggleSubtitles }

  useEffect(() => {
    setCurrentRoom({
      room,
      raiseHand: (up) => latest.current.raiseHand(up),
      setCaptions: async (on) => {
        if (latest.current.areSubtitlesOpen !== on)
          await latest.current.toggleSubtitles()
      },
    })
    return () => {
      setCurrentRoom(null)
      allowOpenAirEntry(undefined)
    }
  }, [room])

  return null
}
