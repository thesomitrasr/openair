// Everything the player can do, by name. The buttons, the keyboard and the OpenAir assistant all use this one list.
(function (g) {
  var num = function (d) { return { type: 'number', description: d }; }, str = function (d) { return { type: 'string', description: d }; };
  var o = function (p, req) { return { type: 'object', properties: p || {}, required: req || [] }; };
  var list = [
    ['get_state', 'What is playing, where it is, and every setting of the player.', o(), 1],
    ['list_playlist', 'The videos and songs in the list, in order, with their numbers.', o(), 1],
    ['open_video', 'Open a video or song from the TheOpenAir folder and play it.', o({ file: str('Name of the file in the OpenAir folder'), start_at: num('Second to start from') }, ['file'])],
    ['play', 'Play. With a number, play that item of the list.', o({ item: num('Number in the list, from 1') })],
    ['pause', 'Pause.', o()],
    ['stop', 'Stop and close the video.', o()],
    ['seek', 'Go to a place in the video. Give seconds, or a time such as 1:02:30.', o({ to: { type: ['number', 'string'], description: 'Seconds, or h:mm:ss' } }, ['to'])],
    ['skip', 'Jump forward, or back with a negative number.', o({ seconds: num('Seconds to jump') }, ['seconds'])],
    ['next', 'Play the next item in the list.', o()],
    ['previous', 'Play the item before.', o()],
    ['set_speed', 'How fast it plays. 1 is normal.', o({ speed: num('0.25 to 4') }, ['speed'])],
    ['set_volume', 'How loud. 100 is normal, up to 200.', o({ percent: num('0 to 200') }, ['percent'])],
    ['mute', 'Sound off or on.', o({ on: { type: 'boolean' } }, ['on'])],
    ['set_repeat', 'Repeat nothing, this one, or the whole list.', o({ mode: { type: 'string', enum: ['off', 'one', 'all'] } }, ['mode'])],
    ['repeat_part', 'Repeat only the part between two times. Leave both out to stop.', o({ from: num('Second it starts'), to: num('Second it ends') })],
    ['shuffle', 'Mix the order of the list, or stop mixing.', o({ on: { type: 'boolean' } }, ['on'])],
    ['load_subtitles', 'Show subtitles from an .srt, .vtt or .ass file in the TheOpenAir folder.', o({ file: str('Name of the subtitle file') }, ['file'])],
    ['set_subtitles', 'Subtitles on or off, their size, and a delay in seconds.', o({ on: { type: 'boolean' }, size: num('50 to 250 percent'), delay: num('Seconds; positive is later') })],
    ['translate_subtitles', 'Translate the open subtitles with the AI model the person set in TheOpenAir Hub, or go back to the original ones. With an online model the subtitle lines leave this device. get_state shows the lines.', o({ to: str('A language, such as Hindi, or original') }, ['to'])],
    ['set_audio_track', 'Pick another language or sound track. Works in the desktop app.', o({ track: num('Number of the track, from 1') }, ['track'])],
    ['set_picture', 'Change the picture. 100 is normal for the first three.', o({ brightness: num('0 to 200'), contrast: num('0 to 200'), color: num('0 to 200'), rotate: { type: 'number', enum: [0, 90, 180, 270] }, fit: { type: 'string', enum: ['fit', 'fill', 'stretch'] } })],
    ['save_picture', 'Save the picture on screen now as a PNG in the TheOpenAir folder.', o({ save_as: str('File name') })],
    ['set_full_screen', 'Full screen on or off.', o({ on: { type: 'boolean' } }, ['on'])],
    ['set_sleep_timer', 'Pause by itself after some minutes. 0 turns it off.', o({ minutes: num('Minutes from now') }, ['minutes'])]
  ];
  g.ACTIONS = list.map(function (a) { return { name: a[0], description: a[1], inputSchema: a[2], annotations: { readOnlyHint: !!a[3], destructiveHint: false } }; });
  if (typeof module !== 'undefined') module.exports = g.ACTIONS;
})(typeof window !== 'undefined' ? window : globalThis);
