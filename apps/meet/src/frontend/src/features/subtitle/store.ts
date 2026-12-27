import { proxy } from 'valtio'

/** True while the person is asked whether speech may go to an online service. */
export const captionsStore = proxy({ asking: false })

export type CaptionLine = { from: string; at: number; text: string }
const MOST = 200

/** The last finished lines, as they were said, for the assistant's read_captions. */
export const captionLines: CaptionLine[] = []
export const keepCaptionLine = (line: CaptionLine) => {
  captionLines.push(line)
  if (captionLines.length > MOST) captionLines.shift()
}
