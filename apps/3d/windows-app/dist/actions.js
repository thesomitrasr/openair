// Everything the 3D app can do, by name. The buttons, the keyboard, "Make with AI" and the OpenAir assistant all use this one list.
(function (g) {
  var num = function (d) { return { type: 'number', description: d }; }, str = function (d) { return { type: 'string', description: d }; }, yes = function (d) { return { type: 'boolean', description: d }; }, one = function (l, d) { return { type: 'string', enum: l, description: d }; };
  var o = function (p, req) { return { type: 'object', properties: p || {}, required: req || [] }; };
  var SHAPES = ['box', 'ball', 'cylinder', 'cone', 'ring', 'pyramid', 'pill', 'half', 'prism', 'star', 'heart', 'gem', 'plate', 'text'], THINGS = ['house', 'tree', 'table', 'chair', 'car', 'robot', 'snowman', 'mug', 'lamp', 'stage'], LIGHT = ['soft', 'sun', 'studio', 'evening', 'night'];
  var look = { x: num('Middle, to the right. 1 is about a meter'), y: num('Middle, up. The floor is 0'), z: num('Middle, to the front'), width: num('Left to right'), height: num('Bottom to top'), depth: num('Back to front'), turn: num('Degrees around, like a turntable'), tilt: num('Degrees forward'), roll: num('Degrees to the side'), color: str('A color such as #019961'), look: one(['plain', 'soft', 'shiny', 'metal', 'glass', 'light'], 'What it is made of. light glows'), roughness: num('0 like a mirror, 100 dull'), metal: num('0 to 100'), glow: num('0 to 100'), opacity: num('0 to 100'), round: num('0 to 100, how round the edges are'), thickness: num('Of a ring, 5 to 95'), text: str('The words, for the shape text'), font: one(['Inter', 'Space Grotesk', 'Playfair Display', 'Bebas Neue', 'Hind']), name: str('Name in the list') };
  var items = { type: 'array', items: { type: 'string' }, description: 'Ids from get_state' };
  var list = [
    ['get_state', 'The scene now: every thing with its id, place, size and color, the light, and where we look from.', o(), 1],
    ['new_scene', 'Start a new, empty 3D scene.', o({ name: str('Its name'), fill: str('Color behind') })],
    ['open_scene', 'Open a saved scene (.oa3d) from the TheOpenAir folder.', o({ file: str('Name of the file') }, ['file'])],
    ['add_shape', 'Add a shape or 3D words. Without a place it stands on the floor, next to the rest.', o(Object.assign({ shape: one(SHAPES, 'prism is a roof, half is half a ball, plate is flat, text is words') }, look), ['shape'])],
    ['add_thing', 'Add a ready thing made of shapes, in the main color.', o({ thing: one(THINGS), x: num('Middle'), z: num('Middle'), turn: num('Degrees'), scale: num('1 is normal') }, ['thing'])],
    ['add_model', 'Add a 3D model (.glb, .obj, .stl) from the TheOpenAir folder.', o({ file: str('Name of the file'), x: num('Middle'), z: num('Middle'), longest_side: num('How big it gets') }, ['file'])],
    ['add_picture', 'Add a picture as a standing board, or put it on a thing with onto.', o({ file: str('Name of the file'), onto: str('Id of a box, ball or cylinder'), x: num('Middle'), z: num('Middle'), height: num('How high') }, ['file'])],
    ['change_items', 'Change things: place, size, turn, color, what they are made of, words. Only what you give changes.', o(Object.assign({ items: items, hidden: yes() }, look), ['items'])],
    ['move_items', 'Move things from where they are.', o({ items: items, right: num('To the right'), up: num('Up'), front: num('To the front') }, ['items'])],
    ['scale_items', 'Make things bigger or smaller together.', o({ items: items, by: num('2 is twice as big, 0.5 is half') }, ['items', 'by'])],
    ['copy_items', 'Copy things, once or many times in a row or around a circle.', o({ items: items, times: num('How many copies, up to 60'), right: num('Step to the right'), up: num('Step up'), front: num('Step to the front'), turn: num('Degrees each copy goes around the middle of the scene') }, ['items'])],
    ['put_down', 'Let things down onto the floor, or onto what is under them.', o({ items: items }, ['items'])],
    ['line_up', 'Line things up with each other.', o({ items: items, along: one(['left', 'middle', 'right', 'front', 'center', 'back', 'bottom', 'top'], 'middle is across, center is front to back') }, ['items', 'along'])],
    ['group_items', 'Keep things together, or take them apart.', o({ items: items, on: yes('false takes them apart') }, ['items'])],
    ['delete_items', 'Take things away. undo brings them back.', o({ items: items }, ['items'])],
    ['set_scene', 'Change the light, the color behind, the floor or the name.', o({ light: one(LIGHT), brightness: num('10 to 300, 100 is normal'), sun: num('Degrees around where the light comes from'), fill: str('Color behind, or none'), floor: yes('Shadows on a floor'), name: str('Name of the scene') })],
    ['set_main_color', 'Change the main color everywhere it is used.', o({ color: str('A color such as #019961') }, ['color'])],
    ['look_from', 'Look from another side.', o({ side: one(['front', 'back', 'left', 'right', 'top', 'corner']), around: num('Degrees around, 0 is the front'), above: num('Degrees above the floor, -10 to 90'), near: num('1 fits everything, smaller is closer'), item: str('Id to look at; leave out for everything') })],
    ['undo', 'Take back the last step.', o()],
    ['redo', 'Do the step again.', o()],
    ['save_picture', 'Save what we see as a picture in the TheOpenAir folder.', o({ width: num('Pixels'), height: num('Pixels'), format: one(['png', 'jpg']), see_through: yes('No color behind, PNG only'), save_as: str('File name') })],
    ['save_video', 'Save a video that goes once around the scene.', o({ seconds: num('2 to 20'), format: one(['mp4', 'webm']), width: num('Pixels'), height: num('Pixels'), save_as: str('File name') })],
    ['save_model', 'Save as a 3D model: glb for Blender, games and websites, stl for 3D printing, obj for old programs.', o({ format: one(['glb', 'stl', 'obj']), items: items, longest_side_mm: num('For stl: how big the print gets, 100 when left out'), save_as: str('File name') })],
    ['save_scene', 'Save the scene in the TheOpenAir folder, to go on later.', o({ save_as: str('File name') })]
  ];
  g.ACTIONS = list.map(function (a) { return { name: a[0], description: a[1], inputSchema: a[2], annotations: { readOnlyHint: !!a[3], destructiveHint: false } }; });
  if (typeof module !== 'undefined') module.exports = g.ACTIONS;
})(typeof window !== 'undefined' ? window : globalThis);
