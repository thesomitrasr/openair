// Everything the motion app can do, by name. The buttons, the keyboard, "Animate with AI" and the OpenAir assistant all use this one list.
(function (g) {
  var num = function (d) { return { type: 'number', description: d }; }, str = function (d) { return { type: 'string', description: d }; }, yes = function (d) { return { type: 'boolean', description: d }; }, one = function (l, d) { return { type: 'string', enum: l, description: d }; };
  var o = function (p, req) { return { type: 'object', properties: p || {}, required: req || [] }; };
  var SIZES = ['wide', 'story', 'post', 'portrait'], MOVES = ['none', 'fade', 'up', 'down', 'right', 'left', 'grow', 'pop', 'spring', 'drop', 'spin', 'type', 'words'], LOOPS = ['none', 'float', 'pulse', 'turn', 'swing', 'shake', 'blink'], EASE = ['smooth', 'linear', 'slow end', 'slow start', 'back', 'bounce', 'spring', 'jump'], FONTS = ['Inter', 'Space Grotesk', 'Playfair Display', 'Caveat', 'Pacifico', 'Bebas Neue', 'Lora', 'Hind'];
  var look = { x: num('Left side, in pixels of the scene'), y: num('Top'), width: num('Pixels'), height: num('Pixels'), turn: num('Degrees'), opacity: num('0 to 100'), fill: str('Color of a box or oval, or none'), stroke: str('Color of its edge, or none'), thickness: num('Of the edge, line or icon'), radius: num('Round corners'), shadow: num('0 to 100'), text: str('Words on it'), size: num('Height of the letters'), font: one(FONTS), weight: num('100 to 900'), align: one(['left', 'center', 'right']), color: str('Color of the words, line or icon'), icon: str('Name of an icon, such as heart or star'), name: str('Name in the list') };
  var time = { start: num('Second it comes'), end: num('Second it goes'), comes: one(MOVES, 'How it comes in'), comes_in: num('Seconds that takes'), goes: one(MOVES, 'How it goes away'), goes_in: num('Seconds that takes'), all_the_time: one(LOOPS, 'What it does while it is there') }, plus = function (p) { return Object.assign({}, p, look, time); }, layer = num('Number from get_state, 1 is at the back');
  var list = [
    ['get_state', 'The animation now: its size, length, and every layer with its number, time and moves.', o(), 1],
    ['new_animation', 'Start a new animation.', o({ size: one(SIZES, 'wide 1920x1080, story 1080x1920, post 1080x1080, portrait 1080x1350'), width: num('Pixels, for your own size'), height: num('Pixels'), seconds: num('How long, up to 300'), fill: str('Color behind, or none'), name: str('Its name') })],
    ['open_animation', 'Open a saved animation (.oamotion) from the TheOpenAir folder.', o({ file: str('Name of the file') }, ['file'])],
    ['change_scene', 'Change the length, size, color behind, or pictures per second.', o({ seconds: num('1 to 300'), width: num('Pixels'), height: num('Pixels'), fill: str('Color, or none'), pictures_per_second: num('12 to 60') })],
    ['add_layer', 'Add words, a box, oval, line or icon, with its place, time and moves.', o(plus({ type: one(['text', 'box', 'oval', 'line', 'icon']) }), ['type'])],
    ['add_scene_part', 'Add a ready moving part at the time you are at: title, name (a name at the bottom), quote, countdown, logo, list or thanks.', o({ part: one(['title', 'name', 'quote', 'countdown', 'logo', 'list', 'thanks']), words: { type: 'array', items: { type: 'string' }, description: 'Words to put in, in order' }, at: num('Second it begins') }, ['part'])],
    ['add_picture', 'Add a picture from the TheOpenAir folder.', o(Object.assign({ file: str('Name of the file') }, look, time), ['file'])],
    ['add_sound', 'Put music or a voice from the TheOpenAir folder under the whole animation. Leave out the file to take it off.', o({ file: str('Name of the file'), volume: num('0 to 200, 100 is normal'), start: num('Second of the sound to begin at') })],
    ['change_layer', 'Change a layer: words, place, look, time or moves. Only what you give changes.', o(plus({ layer: layer, hidden: yes() }), ['layer'])],
    ['copy_layer', 'Copy a layer.', o({ layer: layer }, ['layer'])],
    ['arrange_layer', 'Move a layer in front of or behind the others.', o({ layer: layer, to: one(['front', 'forward', 'backward', 'back']) }, ['layer', 'to'])],
    ['delete_layer', 'Take a layer away. undo brings it back.', o({ layer: layer }, ['layer'])],
    ['add_key', 'Say where and how a layer is at one moment. Between two moments it moves by itself.', o({ layer: layer, at: num('Second of the animation'), x: num('Left side'), y: num('Top'), scale: num('Size in percent, 100 is normal'), turn: num('Degrees'), opacity: num('0 to 100'), color: str('A color'), way: one(EASE, 'How it gets there from the moment before') }, ['layer', 'at'])],
    ['delete_keys', 'Take moments away: the ones at a time, or all of the layer.', o({ layer: layer, at: num('Second; leave out for all') }, ['layer'])],
    ['set_main_color', 'Change the main color everywhere it is used.', o({ color: str('A color such as #019961') }, ['color'])],
    ['go_to', 'Go to a moment.', o({ at: num('Second') }, ['at'])],
    ['play', 'Play from here, or from the start when it is at the end.', o()],
    ['pause', 'Pause.', o()],
    ['undo', 'Take back the last step.', o()],
    ['redo', 'Do the step again.', o()],
    ['save_video', 'Save as an MP4 or WebM video, or a GIF, in the TheOpenAir folder.', o({ format: one(['mp4', 'webm', 'gif']), longest_side: num('Pixels, to make it smaller'), save_as: str('File name') })],
    ['save_picture', 'Save the moment on the screen as a PNG.', o({ at: num('Second'), save_as: str('File name') })],
    ['save_animation', 'Save the animation in the TheOpenAir folder, to go on later.', o({ save_as: str('File name') })]
  ];
  g.ACTIONS = list.map(function (a) { return { name: a[0], description: a[1], inputSchema: a[2], annotations: { readOnlyHint: !!a[3], destructiveHint: false } }; });
  if (typeof module !== 'undefined') module.exports = g.ACTIONS;
})(typeof window !== 'undefined' ? window : globalThis);
