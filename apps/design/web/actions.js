// Everything the design app can do, by name. The buttons, the keyboard and the OpenAir assistant all use this one list.
(function (g) {
  var num = function (d) { return { type: 'number', description: d }; }, str = function (d) { return { type: 'string', description: d }; }, yes = function (d) { return { type: 'boolean', description: d }; }, one = function (l, d) { return { type: 'string', enum: l, description: d }; }, many = function (d) { return { type: 'array', items: { type: 'string' }, description: d }; };
  var o = function (p, req) { return { type: 'object', properties: p || {}, required: req || [] }; };
  var SIZES = ['phone', 'tablet', 'computer', 'website', 'post', 'story', 'slide', 'card', 'a4'], BLOCKS = ['button', 'button2', 'field', 'search', 'top', 'tabs', 'hero', 'card', 'list', 'price', 'person', 'toggle', 'chat'], FONTS = ['Inter', 'Space Grotesk', 'Playfair Display', 'Caveat', 'Pacifico', 'Bebas Neue', 'Lora', 'Hind'];
  var look = { x: num('From the left of its board'), y: num('From the top of its board'), width: num('Pixels'), height: num('Pixels'), turn: num('Degrees'), opacity: num('0 to 100'), fill: str('Color inside, or none'), stroke: str('Color of the edge, or none'), thickness: num('Of the edge, line or icon'), radius: num('Round corners'), shadow: num('0 to 100'), text: str('Words on it'), size: num('Height of the letters'), font: one(FONTS), weight: num('100 to 900'), align: one(['left', 'center', 'right']), color: str('Color of the words, line or icon'), icon: str('Name of an icon, such as heart or house'), name: str('Name in the list'), hidden: yes() };
  var board = str('Name or id of the board. Leave out for the one in use.'), items = many('Ids from get_state');
  var list = [
    ['get_state', 'The design now: its boards, and everything on the board in use with ids, places and words.', o({ board: board }), 1],
    ['new_design', 'Start a new design with one board.', o({ size: one(SIZES), width: num('Pixels, for your own size'), height: num('Pixels'), name: str('Name of the design') })],
    ['open_design', 'Open a saved design (.oadesign) from the TheOpenAir folder.', o({ file: str('Name of the file') }, ['file'])],
    ['add_board', 'Add a board, such as the next screen.', o({ size: one(SIZES), width: num('Pixels'), height: num('Pixels'), name: str('Its name'), fill: str('Color, or none') })],
    ['change_board', 'Change the name, size or color of a board, or make it the one in use.', o({ board: board, name: str('New name'), width: num('Pixels'), height: num('Pixels'), fill: str('Color, or none') })],
    ['copy_board', 'Copy a board with everything on it.', o({ board: board, name: str('Name of the copy') })],
    ['delete_board', 'Take a board away. undo brings it back.', o({ board: board }, ['board'])],
    ['add_item', 'Add one thing: a box, oval, line, text or icon. A box can hold words, such as a button.', o(Object.assign({ type: one(['box', 'oval', 'line', 'text', 'icon']), board: board }, look), ['type'])],
    ['add_block', 'Add a ready block, such as a button, a list or a price card.', o({ block: one(BLOCKS), board: board, x: num('From the left'), y: num('From the top'), words: many('Words to put in, in the order they show') }, ['block'])],
    ['add_picture', 'Add a picture from the TheOpenAir folder.', o({ file: str('Name of the file'), board: board, x: look.x, y: look.y, width: look.width, height: look.height, radius: look.radius, into: str('Id of a picture place to fill instead') }, ['file'])],
    ['change_items', 'Change one or more things. Only what you give changes.', o(Object.assign({ items: items }, look), ['items'])],
    ['move_items', 'Move things by some pixels.', o({ items: items, right: num('Pixels, negative is left'), down: num('Pixels, negative is up') }, ['items'])],
    ['copy_items', 'Copy things, on the same board or to another one.', o({ items: items, to_board: str('Name or id of the board'), right: num('Pixels'), down: num('Pixels') }, ['items'])],
    ['delete_items', 'Take things away. undo brings them back.', o({ items: items }, ['items'])],
    ['align_items', 'Line things up with each other; one thing alone lines up with its board. "gaps" makes the spaces between them even.', o({ items: items, to: one(['left', 'center', 'right', 'top', 'middle', 'bottom', 'gaps across', 'gaps down']) }, ['items', 'to'])],
    ['arrange_items', 'Move things in front of or behind the others.', o({ items: items, to: one(['front', 'forward', 'backward', 'back']) }, ['items', 'to'])],
    ['group_items', 'Keep things together as one, or take them apart.', o({ items: items, on: yes() }, ['items'])],
    ['set_main_color', 'Change the main color everywhere it is used, also in blocks added later.', o({ color: str('A color such as #019961') }, ['color'])],
    ['link_item', 'Tapping this thing goes to another board when the design plays. Leave out the board to take the link off.', o({ item: str('Id from get_state'), to_board: str('Name or id of the board') }, ['item'])],
    ['play', 'Try the design like a real app: full screen, with working links. Off goes back.', o({ on: yes(), board: board })],
    ['undo', 'Take back the last step.', o()],
    ['redo', 'Do the step again.', o()],
    ['export', 'Save a board as a picture (png, jpg or svg), or the whole design as a web page with working links (html), in the TheOpenAir folder.', o({ format: one(['png', 'jpg', 'svg', 'html']), board: board, all_boards: yes('One picture for every board'), scale: num('1 to 4, for png and jpg'), save_as: str('File name') })],
    ['save_design', 'Save the design in the TheOpenAir folder, to go on later.', o({ save_as: str('File name') })]
  ];
  g.ACTIONS = list.map(function (a) { return { name: a[0], description: a[1], inputSchema: a[2], annotations: { readOnlyHint: !!a[3], destructiveHint: false } }; });
  if (typeof module !== 'undefined') module.exports = g.ACTIONS;
})(typeof window !== 'undefined' ? window : globalThis);
