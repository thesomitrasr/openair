/** The meeting OpenAir is joining for the person, so the room page skips its preview screen. */
let entry: string | undefined
export const allowOpenAirEntry = (roomId?: string) => (entry = roomId)
export const isOpenAirEntry = (roomId?: string) => !!roomId && roomId === entry
