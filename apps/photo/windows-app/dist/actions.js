// Everything the photo app can do, by name. The buttons, the keyboard, "Edit with AI" and the OpenAir assistant all use this one list.
(function (g) {
  var num = function (d) { return { type: 'number', description: d }; }, str = function (d) { return { type: 'string', description: d }; }, yes = function (d) { return { type: 'boolean', description: d }; }, one = function (l, d) { return { type: 'string', enum: l, description: d }; };
  var o = function (p, req) { return { type: 'object', properties: p || {}, required: req || [] }; };
  var hundred = function (n) { return num(n + ', -100 to 100, 0 is unchanged'); }, part = function (n) { return num(n + ', 0 to 100'); };
  var FILTERS = ['none', 'bright', 'vivid', 'warm', 'cool', 'golden', 'soft', 'film', 'deep', 'mono', 'noir', 'old', 'leaf'], FONTS = ['Inter', 'Space Grotesk', 'Playfair Display', 'Caveat', 'Pacifico', 'Bebas Neue', 'Lora', 'Hind'], SHAPES = ['square', 'round', 'circle', 'line', 'arrow', 'star', 'heart'];
  var place = { x: num('Middle, from the left, in pixels of the picture'), y: num('Middle, from the top, in pixels of the picture'), turn: num('Degrees'), opacity: num('0 to 100') }, plus = function (p) { return Object.assign({}, p, place); };
  var words = { size: num('Height of the letters in pixels'), color: str('A color such as #019961'), font: one(FONTS, 'Hind also writes Hindi; the others use it for Hindi letters'), bold: yes(), align: one(['left', 'center', 'right']), background: str('A color behind the words, or none'), outline: yes('An edge around the letters'), shadow: yes() };
  var look = { width: num('Pixels'), height: num('Pixels'), color: str('A color such as #019961'), filled: yes('Filled, or only its edge'), thickness: num('Of the edge or line, in pixels') };
  var list = [
    ['get_state', 'The picture now: its size, light and colors, and every layer with its number.', o(), 1],
    ['open_picture', 'Open a picture, or a saved project (.oaphoto), from the TheOpenAir folder.', o({ file: str('Name of the file in the TheOpenAir folder') }, ['file'])],
    ['new_picture', 'Start with an empty picture.', o({ width: num('Pixels'), height: num('Pixels'), color: str('A color, or clear') }, ['width', 'height'])],
    ['adjust', 'Change light and colors. Only the ones you give change.', o({ exposure: hundred('Light'), contrast: hundred('Contrast'), highlights: hundred('The bright parts'), shadows: hundred('The dark parts'), warmth: hundred('Cold to warm'), tint: hundred('Green to pink'), saturation: hundred('How strong the colors are'), fade: part('Washed out'), sharpness: part('Sharpness'), softness: part('Soft and dreamy'), vignette: part('Dark edges'), grain: part('Film grain') })],
    ['apply_filter', 'One ready look for the whole picture.', o({ filter: one(FILTERS), strength: num('0 to 100') }, ['filter'])],
    ['auto_fix', 'Set light, contrast and color to what suits this picture.', o()],
    ['crop', 'Cut the picture. Give a shape such as 1:1, 4:5, 16:9 or original, or a part in pixels of the picture as it is now.', o({ shape: str('Width:height, or original for all of it'), x: num('Left'), y: num('Top'), width: num('Pixels'), height: num('Pixels') })],
    ['rotate', 'Turn the picture a quarter.', o({ direction: one(['right', 'left', 'half']) }, ['direction'])],
    ['flip', 'Mirror the picture.', o({ direction: one(['sideways', 'upside down']) }, ['direction'])],
    ['straighten', 'Tilt the picture a little, so the horizon is level.', o({ degrees: num('-45 to 45, 0 is as it was') }, ['degrees'])],
    ['resize', 'Change the size of the finished picture. Give one side and the other follows.', o({ width: num('Pixels'), height: num('Pixels') })],
    ['add_text', 'Put words on the picture.', o(plus(Object.assign({ text: str('The words') }, words)), ['text'])],
    ['add_shape', 'Put a shape on the picture.', o(plus(Object.assign({ shape: one(SHAPES) }, look)), ['shape'])],
    ['add_picture', 'Put another picture from the TheOpenAir folder on top.', o(plus({ file: str('Name of the file'), width: num('Pixels'), corners: one(['square', 'round', 'circle']) }), ['file'])],
    ['change_layer', 'Change a layer: its words, place, size, color or how see-through it is.', o(plus(Object.assign({ layer: num('Number from get_state'), text: str('New words') }, words, look, { corners: one(['square', 'round', 'circle']), hidden: yes() })), ['layer'])],
    ['arrange_layer', 'Move a layer in front of or behind the others.', o({ layer: num('Number from get_state'), to: one(['front', 'forward', 'backward', 'back']) }, ['layer', 'to'])],
    ['delete_layer', 'Take a layer away. undo brings it back.', o({ layer: num('Number from get_state') }, ['layer'])],
    ['remove_spot', 'Take away a small thing, such as a spot or a wire, and fill it from around it.', o({ x: num('Middle, in pixels of the picture'), y: num('Middle, in pixels of the picture'), size: num('Width in pixels'), to_x: num('For a line: its other end'), to_y: num('For a line: its other end') }, ['x', 'y', 'size'])],
    ['hide_area', 'Hide a part, such as a face or a number, with squares or blur. It is really gone from the saved picture.', o({ x: num('Left'), y: num('Top'), width: num('Pixels'), height: num('Pixels'), with: one(['squares', 'blur']) }, ['x', 'y', 'width', 'height'])],
    ['clear_background', 'Make a plain background see-through. Works when the background has nearly one color. Off brings it back.', o({ on: yes(), amount: num('0 to 100, how different the colors may be. 25 is usual.'), color: str('Put this color behind it, or none') })],
    ['undo', 'Take back the last step.', o()],
    ['redo', 'Do the step again.', o()],
    ['start_over', 'Back to the picture as it was opened. undo brings the changes back.', o()],
    ['save_picture', 'Save the finished picture in the TheOpenAir folder. The original file stays as it is.', o({ save_as: str('File name'), format: one(['jpg', 'png', 'webp']), quality: num('1 to 100, for jpg and webp'), longest_side: num('Pixels, to make it smaller') })],
    ['save_project', 'Save the project with its layers in the TheOpenAir folder, to go on later.', o({ save_as: str('File name') })]
  ];
  g.ACTIONS = list.map(function (a) { return { name: a[0], description: a[1], inputSchema: a[2], annotations: { readOnlyHint: !!a[3], destructiveHint: false } }; });
  if (typeof module !== 'undefined') module.exports = g.ACTIONS;
})(typeof window !== 'undefined' ? window : globalThis);
