import { useParticipants } from '@livekit/components-react'
import { RoomEvent, type Participant } from 'livekit-client'

/** The people who have captions on. While there is one, everyone's speech is turned into text. */
export const useCaptionUsers = (): Participant[] =>
  useParticipants({
    updateOnlyOn: [
      RoomEvent.ParticipantAttributesChanged,
      RoomEvent.ParticipantConnected,
      RoomEvent.ParticipantDisconnected,
    ],
  }).filter((p) => p.attributes.subtitles === 'true')
