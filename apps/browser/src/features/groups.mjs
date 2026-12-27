// Groups of tabs, with a name and a colour.
const COLOURS = ['#019961', '#1f6feb', '#7c3aed', '#d6337c', '#dd6b20', '#0f8b8d'];
export default {
  id: 'groups',
  start(c) {
    c.describe(t => ({ group: t.group || null }));
    const names = () => [...new Set(c.tabs().filter(t => t.w === c.window() && t.group).map(t => t.group.name))];
    return {
      act: {
        groups: names, group: name => { const t = c.current(); name = String(name || '').trim().slice(0, 30); const same = c.tabs().find(x => x.w === t.w && x.group?.name === name); t.group = name ? same?.group || { name, colour: COLOURS[names().length % COLOURS.length], shut: false } : null; if (t.group) c.moveNext(t, x => x.group?.name === name); c.sync(); },
        fold: name => { const l = c.tabs().filter(t => t.w === c.window() && t.group?.name === name); if (!l.length) return; const shut = !l[0].group.shut; for (const t of l) t.group.shut = shut; if (shut && l.includes(c.current())) { const o = c.tabs().find(t => t.w === c.window() && !t.group?.shut); o ? c.go(o) : c.newTab(); } c.sync(); },
        ungroup: name => { for (const t of c.tabs()) if (t.w === c.window() && t.group?.name === name) t.group = null; c.sync(); }, closeGroup: name => { for (const t of c.tabs().filter(t => t.w === c.window() && t.group?.name === name)) c.closeTab(t); },
      },
    };
  },
};
