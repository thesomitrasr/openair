// The original's extra noise filter (@libreaudio/la-call) is GPL-3.0, which would
// oblige us to publish this app's source. The browser's own noise filter stays on:
// see VOICE_AUDIO_CONSTRAINTS.
export const useNoiseReductionAvailable = () => false
