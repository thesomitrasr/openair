// Sends posts when their time comes. Rules: never twice, never hours late without asking, and always say what happened.
import { networks, check, NetworkError } from './networks.mjs';
const LATE = 60 * 60e3, WAITS = [30e3, 2 * 60e3, 10 * 60e3, 30 * 60e3];

export function sender(store, net, told = () => {}) {
  const busy = new Set();
  const { run, all, one } = store;
  function settle(id) {
    const s = all('SELECT state FROM targets WHERE post=?', id).map(t => t.state); if (!s.length || s.some(x => x === 'waiting' || x === 'sending')) return;
    const good = s.filter(x => x === 'sent').length;
    run('UPDATE posts SET state=?, changed=? WHERE id=?', good === s.length ? 'done' : good || s.includes('hand') ? 'partly' : 'failed', Date.now(), id); told();
  }
  async function one_(post, t) {
    const set = (state, more = {}) => { run('UPDATE targets SET state=?, link=?, note=?, sent=?, tries=?, next=? WHERE post=? AND account=?', state, more.link || '', more.note || '', more.sent ?? null, more.tries ?? t.tries, more.next ?? 0, post.id, t.account); told(); };
    const n = networks[t.network], text = t.text ?? post.text;
    const wrong = check(n, text, post.files); if (wrong.length) return set('failed', { note: wrong[0] });
    if (n.kind === 'hand') return set('hand');
    set('sending');
    try {
      const a = store.account(t.account), files = post.files.map(f => ({ ...f, data: store.file(f.id).data }));
      const r = await n.send({ text, files, secret: a.secret, id: `${post.id}:${t.account}`, keep: s => store.keepSecret(a.id, s) }, net);
      store.problem(a.id, ''); set('sent', { link: /^https:\/\//.test(r.link) ? r.link : '', sent: Date.now() });
    } catch (e) {
      if (!(e instanceof NetworkError)) { console.error(e); return set('unsure', { note: 'Something went wrong in the app. Look at the account before you send it again.' }); }
      if (e.gone) store.problem(t.account, e.message);
      if (e.again && t.tries < WAITS.length) { const w = Math.max(e.wait, WAITS[t.tries]); return set('waiting', { tries: t.tries + 1, next: Date.now() + w, note: e.message + ' Trying again soon.' }); }
      set(e.unsure ? 'unsure' : 'failed', { note: e.message });
    }
  }
  async function send(id) {
    if (busy.has(id)) return; busy.add(id);
    try {
      const post = store.post(id), now = Date.now(); run(`UPDATE posts SET state='sending', changed=? WHERE id=?`, now, id); told();
      // One network's trouble doesn't hold up the others.
      await Promise.all(post.targets.filter(t => t.state === 'waiting' && t.next <= now).map(t => one_(post, t))); settle(id);
    } finally { busy.delete(id); }
  }
  async function tick(now = Date.now()) {
    run(`UPDATE posts SET state='missed' WHERE state='scheduled' AND at<?`, now - LATE);
    const due = all(`SELECT id FROM posts WHERE state='scheduled' AND at<=?`, now), again = all(`SELECT DISTINCT p.id FROM posts p JOIN targets t ON t.post=p.id WHERE p.state='sending' AND t.state='waiting' AND t.next<=?`, now);
    await Promise.all([...due, ...again].map(p => send(p.id)));
  }
  return {
    tick, send,
    /** Checks everything first, so that a post never goes to half of the accounts because of something we could have seen. */
    ready(post) { const out = []; if (!post.targets.length) out.push('Pick at least one account.'); for (const t of post.targets) for (const w of check(networks[t.network], t.text ?? post.text, post.files)) if (!out.includes(w)) out.push(w); return out; },
    retry(id, account) { const t = one('SELECT state FROM targets WHERE post=? AND account=?', id, account); if (!t || !['failed', 'unsure'].includes(t.state)) throw Object.assign(new Error('There is nothing to send again.'), { status: 409 }); run(`UPDATE targets SET state='waiting', tries=0, next=0, note='' WHERE post=? AND account=?`, id, account); return send(id); },
    shared(id, account) { const r = run(`UPDATE targets SET state='sent', note='You shared this one.', sent=? WHERE post=? AND account=? AND state='hand'`, Date.now(), id, account); if (!r.changes) throw Object.assign(new Error('That one isn\'t waiting for you.'), { status: 409 }); settle(id); },
    start() { const t = setInterval(() => tick().catch(e => console.error(e)), 5000); tick().catch(e => console.error(e)); return () => clearInterval(t); },
  };
}
