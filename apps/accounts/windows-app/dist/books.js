/* The books themselves: double entry, GST, stock and reports. No screen, no storage, no internet. Own work of Timidlly.
   A company is a list of events that only ever grows. Each event carries a hash of the one before it, so the history of
   every change is part of the file and can't be switched off. Everything else here is worked out from that list.
   Money is whole paise. Quantities are whole thousandths. Prices are whole ten-thousandths of a rupee. Rates are hundredths of a percent. */
(function (g) {
  'use strict';
  function Say(m) { this.message = m; this.name = 'Say'; this.stack = new Error(m).stack; } Say.prototype = Object.create(Error.prototype); // a sentence to show the person
  const no = m => { throw new Say(m); };

  // ---------- numbers
  function scaled(v, places, what) {
    if (typeof v === 'number') { if (!Number.isFinite(v)) no(`${what} is not a number.`); v = Math.abs(v) >= 1e15 ? no(`${what} is too large.`) : String(+v.toFixed(places + 4)); if (/e/i.test(v)) v = (+v).toFixed(places + 4); }
    const s = String(v ?? '').replace(/[,\s\u20b9]/g, ''), m = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(s);
    if (!m || !(m[2] || m[3])) no(`${what} is not a number.`);
    const d = (m[3] || '').replace(/0+$/, ''); if (d.length > places) no(`${what} can have ${places} decimals at most.`);
    const n = Number((m[2] || '0') + d.padEnd(places, '0')); if (!Number.isSafeInteger(n) || n > 9e14) no(`${what} is too large.`);
    return m[1] === '-' && n ? -n : n;
  }
  const paise = (v, w = 'The amount') => scaled(v, 2, w), qty = (v, w = 'The quantity') => scaled(v, 3, w), price = (v, w = 'The price') => scaled(v, 4, w), rate = (v, w = 'The GST rate') => scaled(v, 2, w);
  const div = (a, b) => { let n = BigInt(a), d = BigInt(b); const s = (n < 0n) !== (d < 0n); if (n < 0n) n = -n; if (d < 0n) d = -d; const q = (2n * n + d) / (2n * d); return Number(s ? -q : q); }; // to the nearest, halves away from zero
  const mulDiv = (a, b, c) => div(BigInt(a) * BigInt(b), c);
  const group = s => s.length <= 3 ? s : s.slice(0, -3).replace(/\B(?=(\d\d)+$)/g, ',') + ',' + s.slice(-3);
  const plain = (n, places) => { const a = String(Math.abs(n)).padStart(places + 1, '0'); return (n < 0 ? '-' : '') + a.slice(0, -places) + '.' + a.slice(-places); };
  const money = n => { const a = String(Math.abs(n)).padStart(3, '0'); return (n < 0 ? '-' : '') + group(a.slice(0, -2)) + '.' + a.slice(-2); };
  const trim = s => s.replace(/\.?0+$/, ''), showQty = n => { const p = trim(plain(n, 3)); const [a, b] = p.replace('-', '').split('.'); return (n < 0 ? '-' : '') + group(a) + (b ? '.' + b : ''); };
  const showPrice = n => { let [a, b] = plain(n, 4).split('.'); b = b.replace(/0{1,2}$/, ''); return (n < 0 ? '-' : '') + group(a.replace('-', '')) + '.' + b; }, showRate = n => trim(plain(n, 2)) + '%';
  const rupees = n => n / 100;
  function words(n) {
    const one = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'], ten = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const two = x => x < 20 ? one[x] : ten[x / 10 | 0] + (x % 10 ? ' ' + one[x % 10] : ''), three = x => [x > 99 ? one[x / 100 | 0] + ' Hundred' : '', two(x % 100)].filter(Boolean).join(' ');
    const whole = x => [x >= 1e7 ? whole(Math.floor(x / 1e7)) + ' Crore' : '', two(Math.floor(x / 1e5) % 100) && two(Math.floor(x / 1e5) % 100) + ' Lakh', two(Math.floor(x / 1e3) % 100) && two(Math.floor(x / 1e3) % 100) + ' Thousand', three(x % 1000)].filter(Boolean).join(' ');
    const a = Math.abs(n), r = Math.floor(a / 100), p = a % 100; return (n < 0 ? 'Minus ' : '') + 'Rupees ' + (whole(r) || 'Zero') + (p ? ' and ' + two(p) + ' Paise' : '') + ' Only';
  }

  // ---------- dates, as 2026-12-26
  const isDate = d => /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d + 'T00:00:00Z')) && new Date(d + 'T00:00:00Z').toISOString().slice(0, 10) === d;
  const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10), days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const yearOf = d => +d.slice(0, 4) - (d.slice(5, 7) < '04' ? 1 : 0), yearStart = d => yearOf(d) + '-04-01', yearEnd = d => yearOf(d) + 1 + '-03-31', yearName = d => { const y = yearOf(d); return `${y % 100}`.padStart(2, '0') + '-' + `${(y + 1) % 100}`.padStart(2, '0'); };
  const today = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };

  // ---------- India's states, as GST numbers them. "ut": the State half of the tax is called UTGST there.
  const STATES = { '01': 'Jammu and Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab', '04': 'Chandigarh', '05': 'Uttarakhand', '06': 'Haryana', '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh', 10: 'Bihar', 11: 'Sikkim', 12: 'Arunachal Pradesh', 13: 'Nagaland', 14: 'Manipur', 15: 'Mizoram', 16: 'Tripura', 17: 'Meghalaya', 18: 'Assam', 19: 'West Bengal', 20: 'Jharkhand', 21: 'Odisha', 22: 'Chhattisgarh', 23: 'Madhya Pradesh', 24: 'Gujarat', 26: 'Dadra and Nagar Haveli and Daman and Diu', 27: 'Maharashtra', 29: 'Karnataka', 30: 'Goa', 31: 'Lakshadweep', 32: 'Kerala', 33: 'Tamil Nadu', 34: 'Puducherry', 35: 'Andaman and Nicobar Islands', 36: 'Telangana', 37: 'Andhra Pradesh', 38: 'Ladakh', 97: 'Other territory', 96: 'Outside India' };
  const UT = ['04', '26', '31', '35', '38', '97'];
  const RATES = [0, 25, 150, 300, 500, 1800, 4000], OLD_RATES = [1200, 2800]; // offered in lists; any rate can be typed
  const UNITS = { NOS: 'Numbers', PCS: 'Pieces', KGS: 'Kilograms', GMS: 'Grams', QTL: 'Quintals', TON: 'Tonnes', LTR: 'Litres', MLT: 'Millilitres', MTR: 'Metres', SQF: 'Square feet', SQM: 'Square metres', CBM: 'Cubic metres', BOX: 'Boxes', PAC: 'Packs', BAG: 'Bags', BTL: 'Bottles', DOZ: 'Dozens', SET: 'Sets', PRS: 'Pairs', ROL: 'Rolls', BDL: 'Bundles', CTN: 'Cartons', TBS: 'Tablets', OTH: 'Other' };
  const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, C36 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  function gstinCheck(s) { let t = 0; for (let i = 0; i < 14; i++) { const v = C36.indexOf(s[i]) * (i % 2 ? 2 : 1); t += (v / 36 | 0) + v % 36; } return C36[(36 - t % 36) % 36]; }
  function gstinSays(s) { if (!GSTIN.test(s)) return 'A GST number has 15 characters, like 27ABCDE1234F1Z5.'; if (!STATES[s.slice(0, 2)]) return 'That GST number starts with a State code that does not exist.'; if (gstinCheck(s) !== s[14]) return 'That GST number has a typing mistake: its last character does not match the rest.'; return ''; }

  // ---------- the groups an account can be in. Our own list.
  const GROUPS = {
    property: ['Equipment, vehicles and property', 'asset'], invested: ['Investments', 'asset'], customers: ['Customers', 'asset'], bank: ['Bank accounts', 'asset'], cash: ['Cash', 'asset'], given: ['Deposits and advances given', 'asset'], taxcredit: ['GST credit', 'asset'], otherasset: ['Other things owned', 'asset'],
    capital: ["Owners' money", 'liability'], loans: ['Loans taken', 'liability'], suppliers: ['Suppliers', 'liability'], taxdue: ['Taxes to pay', 'liability'], otherdue: ['Other amounts to pay', 'liability'],
    sales: ['Sales', 'income'], otherincome: ['Other income', 'income'],
    purchases: ['Purchases', 'expense'], direct: ['Costs of making and buying', 'expense'], running: ['Running costs', 'expense']
  };
  const TYPES = { // name, prefix, what its document is
    sale: ['Sale', 'INV-'], purchase: ['Purchase', 'PUR-'], sale_return: ['Credit note', 'CN-'], purchase_return: ['Debit note', 'DN-'], receipt: ['Money in', 'REC-'], payment: ['Money out', 'PAY-'], transfer: ['Transfer', 'TRF-'], journal: ['Journal', 'JRN-'], stock: ['Stock change', 'STK-']
  };
  const DOCS = ['sale', 'purchase', 'sale_return', 'purchase_return'], SUPPLY = { normal: 'Within India', sez_tax: 'To an SEZ, with GST', sez_lut: 'To an SEZ, without GST (bond or LUT)', export_tax: 'Export, with GST', export_lut: 'Export, without GST (bond or LUT)' };
  const KINDS = { taxable: 'Taxable', nil: 'Nil rated', exempt: 'Exempt', nongst: 'Outside GST' };
  const SYSTEM = [['cash', 'Cash', 'cash'], ['capital', "Owner's capital", 'capital'], ['sales', 'Sales', 'sales'], ['purchases', 'Purchases', 'purchases'], ['round', 'Rounding', 'running'],
    ['in_cgst', 'CGST credit', 'taxcredit'], ['in_sgst', 'SGST credit', 'taxcredit'], ['in_igst', 'IGST credit', 'taxcredit'], ['out_cgst', 'CGST on sales', 'taxdue'], ['out_sgst', 'SGST on sales', 'taxdue'], ['out_igst', 'IGST on sales', 'taxdue'],
    ['rcm_cgst', 'CGST to pay ourselves (reverse charge)', 'taxdue'], ['rcm_sgst', 'SGST to pay ourselves (reverse charge)', 'taxdue'], ['rcm_igst', 'IGST to pay ourselves (reverse charge)', 'taxdue']];
  const READY = [['Drawings', 'capital'], ['Freight and delivery inwards', 'direct'], ['Wages for making goods', 'direct'], ['Rent', 'running'], ['Salaries', 'running'], ['Electricity', 'running'], ['Phone and internet', 'running'], ['Travel', 'running'], ['Office supplies', 'running'], ['Repairs', 'running'], ['Advertising', 'running'], ['Professional fees', 'running'], ['Bank charges', 'running'], ['Interest paid', 'running'], ['Depreciation', 'running'], ['Bad debts', 'running'], ['GST late fees and interest', 'running'], ['Interest received', 'otherincome'], ['Discount received', 'otherincome'], ['Discount allowed', 'running'], ['TDS to pay', 'taxdue'], ['TDS taken from us', 'given']];

  // ---------- SHA-256, so the books can be checked anywhere and at once
  const K = [], H0 = []; for (let n = 2, c = 0; c < 64; n++) { let p = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) { p = false; break; } if (p) { const f = x => (x - Math.floor(x)) * 4294967296 | 0; if (c < 8) H0.push(f(Math.sqrt(n))); K.push(f(Math.cbrt(n))); c++; } }
  function sha(text) {
    const b = new TextEncoder().encode(text), len = b.length, L = (len + 9 + 63 >> 6) << 6, m = new Uint8Array(L); m.set(b); m[len] = 128; const v = new DataView(m.buffer); v.setUint32(L - 8, Math.floor(len / 536870912)); v.setUint32(L - 4, len << 3);
    const h = H0.slice(), w = new Int32Array(64), r = (x, n) => x >>> n | x << 32 - n;
    for (let o = 0; o < L; o += 64) {
      for (let i = 0; i < 16; i++) w[i] = v.getInt32(o + i * 4); for (let i = 16; i < 64; i++) { const x = w[i - 15], y = w[i - 2]; w[i] = w[i - 16] + (r(x, 7) ^ r(x, 18) ^ x >>> 3) + w[i - 7] + (r(y, 17) ^ r(y, 19) ^ y >>> 10) | 0; }
      let [A, B, C, D, E, F, G, H] = h; for (let i = 0; i < 64; i++) { const t = H + (r(E, 6) ^ r(E, 11) ^ r(E, 25)) + (E & F ^ ~E & G) + K[i] + w[i] | 0, u = (r(A, 2) ^ r(A, 13) ^ r(A, 22)) + (A & B ^ A & C ^ B & C) | 0; H = G; G = F; F = E; E = D + t | 0; D = C; C = B; B = A; A = t + u | 0; }
      [A, B, C, D, E, F, G, H].forEach((x, i) => { h[i] = h[i] + x | 0; });
    }
    return h.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }
  const newId = p => p + Array.from(g.crypto.getRandomValues(new Uint8Array(6)), x => x.toString(16).padStart(2, '0')).join('');
  const copy = o => JSON.parse(JSON.stringify(o)), text = (v, n = 200) => String(v ?? '').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, n), tidy = o => { for (const k of Object.keys(o)) if (o[k] === undefined || o[k] === '' || o[k] === null || o[k] === false) delete o[k]; return o; };

  // ---------- one document's figures. Used by the form, the books and the printed invoice, so they can never differ.
  function taxOf(company, e) {
    const buying = e.type === 'purchase' || e.type === 'purchase_return', regular = company.gst === 'regular', sup = e.supply || 'normal';
    if (!buying && !regular) return 'none'; if (/_lut$/.test(sup)) return 'zero'; if (sup !== 'normal') return 'igst'; if (buying && e.pos === '96' && !e.rcm) return 'zero';
    const here = company.state, there = e.pos || here; return there === here ? 'split' : 'igst';
  }
  function figures(company, e) {
    const buying = e.type === 'purchase' || e.type === 'purchase_return', mode = taxOf(company, e), sum = { taxable: 0, cgst: 0, sgst: 0, igst: 0, tax: 0, before: 0, discount: 0 }, by = new Map();
    const lines = e.lines.map(l => {
      const amount = mulDiv(l.qty, l.price, 100000), off = l.offPct ? mulDiv(amount, l.offPct, 10000) : l.off || 0, net = amount - off, r = l.kind === 'taxable' && mode !== 'none' && mode !== 'zero' && (buying || !e.rcm) ? l.rate : 0; let taxable = net, cgst = 0, sgst = 0, igst = 0;
      if (r) {
        if (e.inclusive) { taxable = mulDiv(net, 10000, 10000 + r); let t = net - taxable; if (mode === 'split' && t % 2) { taxable += 1; t -= 1; } if (mode === 'split') cgst = sgst = t / 2; else igst = t; }
        else if (mode === 'split') cgst = sgst = mulDiv(taxable, r, 20000); else igst = mulDiv(taxable, r, 10000);
      }
      const tax = cgst + sgst + igst, x = { ...l, amount, discount: off, taxable, cgst, sgst, igst, tax, total: taxable + (e.rcm ? 0 : tax), charged: r, claim: buying && company.gst === 'regular' && l.claim !== false && !!(e.rcm || e.buyer?.gstin) };
      sum.before += amount; sum.discount += off; sum.taxable += taxable; sum.cgst += cgst; sum.sgst += sgst; sum.igst += igst; sum.tax += tax;
      const k = l.kind + r, b = by.get(k) || { kind: l.kind, rate: r, taxable: 0, cgst: 0, sgst: 0, igst: 0, tax: 0 }; b.taxable += taxable; b.cgst += cgst; b.sgst += sgst; b.igst += igst; b.tax += tax; by.set(k, b); return x;
    });
    const raw = sum.taxable + (e.rcm ? 0 : sum.tax), total = e.exact ? raw : div(raw, 100) * 100;
    return { mode, lines, ...sum, raw, round: total - raw, total, rates: [...by.values()].sort((a, b) => a.rate - b.rate) };
  }

  // ---------- a company's books
  class Books {
    constructor() { this.events = []; this.company = null; this.accounts = new Map(); this.items = new Map(); this.entries = new Map(); this.lock = ''; this.last = ''; this.clear(); }
    clear() { this._list = null; this._posts = this._posts || new Map(); this._stock = null; }

    // events: the only way anything changes
    make(op, data, who) { // checks and prepares an event without applying it, so it is stored first and only then counts
      const ev = { n: this.events.length + 1, at: new Date().toISOString(), by: text(who, 60) || 'You', op, data }; ev.hash = sha(this.last + JSON.stringify([ev.n, ev.at, ev.by, ev.op, ev.data])); return ev;
    }
    apply(ev) {
      if (ev.n !== this.events.length + 1) no(`The change history is not whole: number ${this.events.length + 1} is missing.`);
      if (ev.hash !== sha(this.last + JSON.stringify([ev.n, ev.at, ev.by, ev.op, ev.data]))) no(`The change history was altered at number ${ev.n}. This file was changed outside the app or is damaged.`);
      const d = ev.data;
      switch (ev.op) {
        case 'company.new': if (ev.n !== 1) no('A company can only start once.'); this.company = copy(d.company); for (const a of d.accounts) this.accounts.set(a.id, copy(a)); break;
        case 'company.set': Object.assign(this.company, copy(d)); this._posts.clear(); break;
        case 'account.put': this.accounts.set(d.id, copy(d)); break;
        case 'account.remove': this.accounts.delete(d.id); break;
        case 'item.put': this.items.set(d.id, copy(d)); break;
        case 'item.remove': this.items.delete(d.id); break;
        case 'entry.put': this.entries.set(d.id, { ...copy(d), n: this.entries.get(d.id)?.n || ev.n }); this._posts.delete(d.id); break;
        case 'entry.cancel': { const e = this.entries.get(d.id); if (e) this.entries.set(d.id, { ...e, cancelled: true, why: d.why }); this._posts.delete(d.id); break; }
        case 'lock.set': this.lock = d.until; break;
        default: no('This file was made by a newer version of the app: it has a change called "' + ev.op + '". Please update the app.');
      }
      this.events.push(ev); this.last = ev.hash; this.clear(); return ev;
    }
    static read(txt) { // a file of events. A last line cut off by a power failure is left out and reported.
      const b = new Books(), l = txt.split('\n'); let cut = false; if (l[l.length - 1] === '') l.pop();
      l.forEach((s, i) => { let ev; try { ev = JSON.parse(s); } catch { if (i === l.length - 1 && i) { cut = true; return; } no(i ? `Line ${i + 1} of this file can't be read. The file is damaged.` : 'This is not a TheOpenAir Accounts file.'); } if (!i && ev.op !== 'company.new') no('This is not a TheOpenAir Accounts file.'); b.apply(ev); });
      if (!b.company) no('This is not a TheOpenAir Accounts file.'); b.cut = cut; return b;
    }
    /** A copy to try things on: what happens there stays there. */
    fork() { const b = new Books(); b.events = this.events.slice(); b.last = this.last; b.lock = this.lock; b.company = copy(this.company); b.accounts = new Map(this.accounts); b.items = new Map(this.items); b.entries = new Map(this.entries); b._posts = new Map(this._posts); return b; }
    write() { return this.events.map(e => JSON.stringify(e) + '\n').join(''); }

    // company
    static start(c, who) {
      const b = new Books(), company = b.checkCompany({ gst: 'none', roundTotals: true, ...c, id: newId('c'), format: 1 });
      const accounts = [...SYSTEM.map(([id, name, group]) => ({ id, name, group, system: true })), ...READY.map(([name, group], i) => ({ id: 'r' + i, name, group }))];
      const ev = b.make('company.new', { company, accounts }, who); b.apply(ev); return b;
    }
    checkCompany(c) {
      const o = { id: c.id, format: c.format, name: text(c.name, 100), legal: text(c.legal, 100), address: text(c.address, 400), state: String(c.state || '').padStart(2, '0'), gst: c.gst, gstin: text(c.gstin, 15).toUpperCase(), pan: text(c.pan, 10).toUpperCase(), phone: text(c.phone, 40), email: text(c.email, 100), start: c.start, prefixes: c.prefixes && { ...c.prefixes }, roundTotals: c.roundTotals !== false, big: !!c.big, bank: text(c.bank, 400), terms: text(c.terms, 600) };
      if (!o.name) no('What is the company called?'); if (!['regular', 'composition', 'none'].includes(o.gst)) no('GST is regular, composition or none.');
      if (o.gst !== 'none') { const s = gstinSays(o.gstin); if (s) no(s); if (c.state && o.state !== '00' && o.state !== o.gstin.slice(0, 2)) no(`The GST number is from ${STATES[o.gstin.slice(0, 2)]}, but the State chosen is ${STATES[o.state] || 'unknown'}.`); o.state = o.gstin.slice(0, 2); } else o.gstin = '';
      if (!STATES[o.state] || o.state === '96') no('Which State is the company in?'); if (!isDate(o.start)) no('From which date do the books start?');
      if (o.pan && !/^[A-Z]{5}\d{4}[A-Z]$/.test(o.pan)) no('A PAN has 10 characters, like ABCDE1234F.');
      if (o.prefixes) for (const [k, v] of Object.entries(o.prefixes)) { if (!v) { delete o.prefixes[k]; continue; } if (!TYPES[k]) no('Unknown kind of entry.'); if (!/^[A-Za-z0-9/-]{0,6}$/.test(v)) no('The start of a number can have up to 6 letters, digits, - and /.'); }
      return o;
    }
    setCompany(p) {
      const next = this.checkCompany({ ...this.company, ...p, id: this.company.id, format: 1 }), live = this.list().length;
      if (live && next.start !== this.company.start) { const first = this.list()[0].date; if (next.start > first) no(`There are entries from ${first} already, so the books can't start later.`); if (this.lock) no('The books are locked, so their start can\'t move.'); }
      if (live && (next.state !== this.company.state || next.gst !== this.company.gst)) no('The State and the kind of GST can\'t change once there are entries, because old invoices would change. Start a new company for that.');
      return ['company.set', next];
    }

    // accounts, customers and suppliers
    account(id) { return this.accounts.get(id) || no('That account is not in these books.'); }
    findAccount(name, groups) { const q = text(name).toLowerCase(), l = [...this.accounts.values()].filter(a => !groups || groups.includes(a.group)), x = l.filter(a => a.id === name || a.name.toLowerCase() === q); if (x.length === 1) return x[0]; const y = l.filter(a => a.name.toLowerCase().includes(q)); if (q && y.length === 1) return y[0]; no(y.length ? `Which one do you mean: ${y.slice(0, 8).map(a => a.name).join(', ')}?` : `There is no account called ${text(name, 60)}.`); }
    putAccount(a) {
      const old = a.id && this.accounts.get(a.id), o = tidy({ id: old ? a.id : newId('a'), name: text(a.name, 100), group: a.group, system: old?.system, gstin: text(a.gstin, 15).toUpperCase(), state: a.state ? String(a.state).padStart(2, '0') : '', address: text(a.address, 400), phone: text(a.phone, 40), email: text(a.email, 100), pan: text(a.pan, 10).toUpperCase(), days: a.days === undefined || a.days === '' ? undefined : Math.max(0, Math.min(3650, Math.round(+a.days) || 0)), opening: a.opening ? Math.round(a.opening) : undefined, note: text(a.note, 400) });
      if (!o.name) no('What is it called?'); if (!GROUPS[o.group]) no('Choose a group for this account.');
      if ([...this.accounts.values()].some(x => x.id !== o.id && x.name.toLowerCase() === o.name.toLowerCase())) no(`There is already an account called ${o.name}.`);
      if (old?.system && (o.name !== old.name || o.group !== old.group)) no(`${old.name} is used by the app itself, so its name and group stay.`);
      if (old && old.group !== o.group && this.used(o.id)) { if (GROUPS[old.group][1] !== GROUPS[o.group][1] || [old.group, o.group].some(x => ['customers', 'suppliers', 'cash', 'bank'].includes(x))) no('This account has entries, so it can only move to a similar group.'); }
      if (o.gstin) { const s = gstinSays(o.gstin); if (s) no(s); if (o.state && o.state !== o.gstin.slice(0, 2)) no(`That GST number is from ${STATES[o.gstin.slice(0, 2)]}, but the State chosen is ${STATES[o.state]}.`); o.state = o.gstin.slice(0, 2); }
      if (o.state && !STATES[o.state]) no('That State code does not exist.'); if ((o.opening || 0) !== (old?.opening || 0) && this.lock) no(`The books are locked up to ${this.lock}, so opening balances stay.`);
      return ['account.put', o];
    }
    used(id) { for (const e of this.entries.values()) if (e.party === id || e.money === id || e.to === id || (e.lines || []).some(l => l.account === id)) return true; return [...this.items.values()].some(i => i.saleAccount === id || i.buyAccount === id); }
    removeAccount(id) { const a = this.account(id); if (a.system) no(`${a.name} is used by the app itself.`); if (this.used(id)) no(`${a.name} has entries or items, so it stays. Its history would be lost.`); if (a.opening) no(`${a.name} has an opening balance. Set it to 0 first.`); return ['account.remove', { id, name: a.name }]; }

    // things sold and bought
    item(id) { return this.items.get(id) || no('That item is not in these books.'); }
    findItem(name) { const q = text(name).toLowerCase(), l = [...this.items.values()], x = l.filter(i => i.id === name || i.name.toLowerCase() === q || i.code && i.code.toLowerCase() === q); if (x.length === 1) return x[0]; const y = l.filter(i => i.name.toLowerCase().includes(q)); if (q && y.length === 1) return y[0]; no(y.length ? `Which one do you mean: ${y.slice(0, 8).map(i => i.name).join(', ')}?` : `There is no item called ${text(name, 60)}.`); }
    putItem(i) {
      const old = i.id && this.items.get(i.id), o = tidy({ id: old ? i.id : newId('i'), name: text(i.name, 120), code: text(i.code, 40), service: !!i.service, hsn: text(i.hsn, 8), unit: i.unit || 'NOS', kind: i.kind || 'taxable', rate: i.rate || 0, sell: i.sell || 0, buy: i.buy || 0, saleAccount: i.saleAccount, buyAccount: i.buyAccount, low: i.low || 0, note: text(i.note, 400) });
      if (!o.service) { if (i.openQty) o.openQty = i.openQty; if (i.openValue) o.openValue = i.openValue; } if (!o.name) no('What is the item called?'); o.kind = o.kind || 'taxable'; o.rate = o.rate || 0;
      if ([...this.items.values()].some(x => x.id !== o.id && x.name.toLowerCase() === o.name.toLowerCase())) no(`There is already an item called ${o.name}.`);
      if (!UNITS[o.unit]) no('Choose a unit for this item.'); if (!KINDS[o.kind]) no('Is it taxable, nil rated, exempt or outside GST?'); if (o.kind !== 'taxable') o.rate = 0; if (o.rate < 0 || o.rate > 10000) no('The GST rate is between 0 and 100%.'); if (o.hsn && !/^(\d{2}|\d{4}|\d{6}|\d{8})$/.test(o.hsn)) no('An HSN or SAC code has 2, 4, 6 or 8 digits.');
      for (const k of ['sell', 'buy', 'low', 'openQty', 'openValue']) if (o[k] < 0) no('An amount here can\'t be below zero.'); if (o.openValue && !o.openQty) no('There is a value for the opening stock but no quantity.');
      if (o.saleAccount && GROUPS[this.account(o.saleAccount).group][1] !== 'income') no('Sales of an item go to an income account.'); if (o.buyAccount && !['expense', 'asset'].includes(GROUPS[this.account(o.buyAccount).group][1])) no('Purchases of an item go to a cost account.');
      if (old && !!old.service !== !!o.service && this.itemUsed(o.id)) no('This item has entries, so it can\'t change between goods and a service.');
      if (this.lock && ((old?.openQty || 0) !== (o.openQty || 0) || (old?.openValue || 0) !== (o.openValue || 0))) no(`The books are locked up to ${this.lock}, so opening stock stays.`); return ['item.put', o];
    }
    itemUsed(id) { for (const e of this.entries.values()) if ((e.lines || []).some(l => l.item === id)) return true; return false; }
    removeItem(id) { const i = this.item(id); if (this.itemUsed(id)) no(`${i.name} has entries, so it stays.`); if (i.openQty) no(`${i.name} has opening stock. Set it to 0 first.`); return ['item.remove', { id, name: i.name }]; }

    // entries
    list() { if (!this._list) { const o = { purchase: 0, sale_return: 0, stock: 1 }; this._list = [...this.entries.values()].filter(e => !e.cancelled).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (o[a.type] ?? 2) - (o[b.type] ?? 2) || a.n - b.n); } return this._list; }
    every() { return [...this.entries.values()].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.n - b.n); }
    entry(id) { return this.entries.get(id) || no('That entry is not in these books.'); }
    prefix(type) { return this.company.prefixes?.[type] ?? TYPES[type][1]; }
    nextNo(type, date) {
      const y = yearName(date), p = this.prefix(type), end = '/' + y; let top = 0;
      for (const e of this.entries.values()) if (e.type === type && yearOf(e.date) === yearOf(date) && e.no.startsWith(p) && e.no.endsWith(end)) { const m = e.no.slice(p.length, -end.length); if (/^\d+$/.test(m)) top = Math.max(top, +m); }
      return p + String(top + 1).padStart(4, '0') + end;
    }
    /** Checks an entry and gives back the event to store and things worth knowing. Throws a sentence when it can't be kept. */
    putEntry(x) {
      const c = this.company, old = x.id && this.entries.get(x.id), warn = []; if (!TYPES[x.type]) no('What kind of entry is it?'); if (x.id && !old) no('That entry is not in these books.'); if (old?.cancelled) no('That entry was cancelled. Make a new one.'); if (old && old.type !== x.type) no('An entry can\'t change its kind. Cancel it and make a new one.');
      if (!isDate(x.date)) no('That date does not exist.'); if (x.date < c.start) no(`The books start on ${c.start}. Older amounts go into the opening balances.`); if (this.lock && (x.date <= this.lock || old && old.date <= this.lock)) no(`The books are locked up to ${this.lock}.`); if (x.date > addDays(today(), 366)) no('That date is more than a year away.'); if (x.date > today()) warn.push('The date is in the future.');
      const e = { id: old ? old.id : newId('e'), type: x.type, no: text(x.no, 30), date: x.date }; if (!e.no) e.no = old && yearOf(old.date) === yearOf(x.date) ? old.no : this.nextNo(x.type, x.date);
      if (x.type !== 'purchase' && DOCS.includes(x.type) && !/^[A-Za-z0-9/-]{1,16}$/.test(e.no)) no('GST rules allow 16 characters at most in a number: letters, digits, - and /.');
      for (const o of this.entries.values()) if (o.id !== e.id && o.type === e.type && o.no.toLowerCase() === e.no.toLowerCase() && yearOf(o.date) === yearOf(e.date)) no(`${TYPES[e.type][0]} ${e.no} exists already in this year.`);
      e.note = text(x.note, 1000);
      if (DOCS.includes(x.type)) this.document(e, x, old, warn);
      else if (x.type === 'receipt' || x.type === 'payment') {
        const m = this.account(x.money); if (!['cash', 'bank'].includes(m.group)) no('Choose the cash or bank account.'); e.money = m.id; e.ref = text(x.ref, 60);
        e.lines = (x.lines || []).filter(l => l.account || l.amount).map(l => { const a = this.account(l.account || no('Choose who or what it was for.')); if (a.id === m.id) no('Money can\'t go from an account to itself.'); if (['cash', 'bank'].includes(a.group)) no('To move money between your own accounts, use Transfer.'); if (!Number.isSafeInteger(l.amount) || l.amount <= 0) no('How much was it?'); return tidy({ account: a.id, amount: l.amount, note: text(l.note) }); }); if (!e.lines.length) no('Who or what was it for?');
        e.settle = this.checkSettle(e, x.settle || []); if (!e.settle.length) delete e.settle;
      } else if (x.type === 'transfer') { const a = this.account(x.money), b = this.account(x.to); if (a.id === b.id) no('Choose two different accounts.'); if (![a, b].every(q => ['cash', 'bank'].includes(q.group))) no('A transfer is between cash and bank accounts.'); if (!Number.isSafeInteger(x.amount) || x.amount <= 0) no('How much was it?'); Object.assign(e, { money: a.id, to: b.id, amount: x.amount, ref: text(x.ref, 60) }); }
      else if (x.type === 'journal') { let dr = 0, cr = 0; e.lines = (x.lines || []).filter(l => l.account || l.dr || l.cr).map(l => { const a = this.account(l.account || no('Choose an account on every line.')); const d = l.dr || 0, k = l.cr || 0; if (![d, k].every(Number.isSafeInteger) || d < 0 || k < 0 || !!d === !!k) no('Each line has either a debit or a credit.'); dr += d; cr += k; return tidy({ account: a.id, dr: d || undefined, cr: k || undefined, note: text(l.note) }); }); if (e.lines.length < 2) no('A journal has at least two lines.'); if (dr !== cr) no(`Debits are ${money(dr)} and credits are ${money(cr)}. They must be the same.`); if (x.setoff) e.setoff = text(x.setoff, 20); }
      else { e.lines = (x.lines || []).filter(l => l.item || l.qty).map(l => { const i = this.item(l.item || no('Choose an item.')); if (i.service) no(`${i.name} is a service, so it has no stock.`); if (!Number.isSafeInteger(l.qty) || !l.qty) no('How many came in or went out?'); if (l.price < 0) no('A price can\'t be below zero.'); return tidy({ item: i.id, qty: l.qty, price: l.qty > 0 && l.price ? l.price : undefined }); }); if (!e.lines.length) no('Choose an item.'); }
      tidy(e); this.warnStock(e, warn); return { event: ['entry.put', e], entry: e, warnings: warn };
    }
    document(e, x, old, warn) {
      const c = this.company, buying = x.type === 'purchase' || x.type === 'purchase_return', p = this.account(x.party || no(buying ? 'Who did you buy from?' : 'Who is it for?')); if (!['customers', 'suppliers', 'cash', 'bank'].includes(p.group)) no('Choose a customer, a supplier, cash or a bank account.');
      if (old && old.party !== p.id && (this.settled().get(old.id) || this.list().some(o => o.of === old.id))) no('Money or a return is already matched to this bill, so it stays with the same person. Take that off first.');
      e.party = p.id; const b = x.buyer || {}, walk = ['cash', 'bank'].includes(p.group); e.buyer = tidy({ name: text(b.name, 100) || (walk ? '' : p.name), address: text(b.address ?? p.address, 400), gstin: text(b.gstin ?? p.gstin, 15).toUpperCase(), state: String(b.state || (b.gstin ?? p.gstin)?.slice(0, 2) || p.state || '').padStart(2, '0').replace('00', ''), ship: text(b.ship, 400) });
      if (e.buyer.gstin) { const s = gstinSays(e.buyer.gstin); if (s) no(s); if (e.buyer.state !== e.buyer.gstin.slice(0, 2)) no('The State does not match the GST number.'); }
      e.supply = x.supply && x.supply !== 'normal' ? x.supply : undefined; if (e.supply && !SUPPLY[e.supply]) no('Unknown kind of supply.'); e.pos = String(x.pos || (/^export/.test(e.supply || '') ? '96' : e.buyer.state) || c.state).padStart(2, '0'); if (!STATES[e.pos]) no('Which State is the place of supply?'); if (e.pos === '96' && !buying && !/^export/.test(e.supply || '')) no('For a sale outside India, choose Export.');
      e.rcm = !!x.rcm; e.inclusive = !!x.inclusive; if (e.rcm && e.inclusive) no('With reverse charge the price has no GST in it.'); e.exact = x.exact ?? (x.round === undefined ? !old && !c.roundTotals : !x.round); e.ref = text(x.ref, 60); if (x.refDate) { if (!isDate(x.refDate)) no('The date of their bill does not exist.'); e.refDate = x.refDate; }
      if (x.due) { if (!isDate(x.due) || x.due < e.date) no('The due date is before the date of the entry.'); e.due = x.due; } else if (!walk && !/_return$/.test(e.type)) e.due = addDays(e.date, p.days || 0);
      e.lines = (x.lines || []).filter(l => l.item || l.account || l.text || l.price).map((l, n) => {
        const i = l.item ? this.item(l.item) : null, at = `Line ${n + 1}: `, a = this.account(l.account || (buying ? i?.buyAccount || 'purchases' : i?.saleAccount || 'sales')), nat = GROUPS[a.group][1];
        if (buying ? !['expense', 'asset'].includes(nat) || ['customers', 'cash', 'bank', 'taxcredit'].includes(a.group) : nat !== 'income' && !['property', 'running', 'direct'].includes(a.group)) no(at + (buying ? 'a purchase goes to a cost or something you own.' : 'a sale goes to an income account.'));
        const o = { item: i?.id, account: a.id, text: text(l.text, 300) || i?.name || a.name, hsn: text(l.hsn ?? i?.hsn, 8), unit: l.unit || i?.unit, qty: l.qty ?? 1000, price: l.price ?? (buying ? i?.buy : i?.sell) ?? 0, off: l.off, offPct: l.offPct, kind: l.kind || i?.kind || 'taxable', rate: l.rate ?? i?.rate ?? 0 };
        if (!Number.isSafeInteger(o.qty) || o.qty <= 0) no(at + 'how many?'); if (!Number.isSafeInteger(o.price) || o.price < 0) no(at + 'what is the price?'); if (!KINDS[o.kind]) no(at + 'is it taxable, nil rated, exempt or outside GST?'); if (o.kind !== 'taxable') o.rate = 0; if (!Number.isInteger(o.rate) || o.rate < 0 || o.rate > 10000) no(at + 'the GST rate is between 0 and 100%.'); if (o.off < 0 || o.offPct < 0 || o.offPct > 10000) no(at + 'the discount is not right.'); if (o.hsn && !/^(\d{2}|\d{4}|\d{6}|\d{8})$/.test(o.hsn)) no(at + 'an HSN or SAC code has 2, 4, 6 or 8 digits.'); if (o.off && o.off > mulDiv(o.qty, o.price, 100000)) no(at + 'the discount is more than the amount.');
        const r = o.rate; tidy(o); o.rate = r; if (o.price === undefined) o.price = 0; if (buying && l.claim === false) o.claim = false; return o;
      });
      if (!e.lines.length) no('Add at least one line.'); if (/_return$/.test(e.type) && x.of) { const f = this.entry(x.of); if (f.type !== e.type.replace('_return', '')) no('That is not the right kind of bill to give back from.'); if (f.cancelled) no('That bill was cancelled.'); if (f.party !== e.party) no('That bill is from someone else.'); if (f.date > e.date) no('The return is before the bill it belongs to.'); e.of = f.id; const others = this.list().filter(o => o.of === f.id && o.id !== e.id && o.type === e.type).reduce((s, o) => s + figures(c, o).total, 0); if (others + figures(c, e).total > figures(c, f).total) warn.push('This gives back more than the bill was for.'); }
      const f = figures(c, e); if (f.total < 0) no('The total is below zero.'); if (c.gst === 'regular' && !buying) { const need = c.big ? 6 : 4; if (e.lines.some(l => (l.hsn || '').length < need) && (c.big || e.buyer.gstin)) warn.push(`An HSN or SAC code of ${need} digits is needed on this invoice.`); if (!e.buyer.gstin && f.taxable >= 5000000 && !(e.buyer.name && e.buyer.address)) warn.push('From 50,000 rupees, an invoice to someone without a GST number needs their name and address.'); }
      if (/_return$/.test(e.type) && !e.of && c.gst === 'regular') warn.push('A credit or debit note under GST names the invoice it belongs to.');
      if (e.type === 'purchase') { if (e.ref) { const t = this.list().find(o => o.id !== e.id && o.type === 'purchase' && o.party === e.party && (o.ref || '').toLowerCase() === e.ref.toLowerCase() && yearOf(o.date) === yearOf(e.date)); if (t) { if (!x.twice) no(`Bill ${e.ref} from ${p.name} is already in the books as ${t.no}. If it is a different bill with the same number, say so.`); warn.push('This bill number was used before by the same supplier.'); } } else if (!walk) warn.push('Their bill number is missing.'); if (c.gst === 'regular' && f.tax && !e.rcm && !e.buyer.gstin) warn.push('The supplier has no GST number here, so the GST on this bill counts as a cost and not as credit.'); if (e.pos === '96' && !e.rcm) warn.push('GST on goods from abroad is paid at customs, so none is added here. Enter it with a journal. For a service from abroad, switch reverse charge on.'); }
    }
    checkSettle(e, l) {
      const kind = e.type === 'receipt' ? ['sale', 'purchase_return'] : ['purchase', 'sale_return'], room = new Map(); for (const q of e.lines) room.set(q.account, (room.get(q.account) || 0) + q.amount);
      return l.filter(s => s.amount && !this.entries.get(s.entry)?.cancelled).map(s => { if (!Number.isSafeInteger(s.amount) || s.amount < 0) no('The amount for a bill is not right.'); let who; if (/^open:/.test(s.entry)) who = this.account(s.entry.slice(5)).id; else { const b = this.entry(s.entry); if (!kind.includes(b.type) || b.cancelled) no(`${b.no} is not a bill this money can be for.`); who = b.party; } const left = (room.get(who) || 0) - s.amount; if (left < 0) no('More is put against bills than the money that moved.'); room.set(who, left);
        const open = this.openAmount(s.entry, e.id); if (s.amount > open) no(`Only ${money(open)} is still open on that bill.`); return { entry: s.entry, amount: s.amount }; });
    }
    cancelEntry(id, why) { const e = this.entry(id); if (e.cancelled) no('It is cancelled already.'); if (this.lock && e.date <= this.lock) no(`The books are locked up to ${this.lock}.`); const f = this.list().filter(o => o.of === id); if (f.length) no(`${f.map(o => o.no).join(', ')} belongs to it. Cancel that first.`); return ['entry.cancel', { id, no: e.no, why: text(why, 300) || no('Say in a few words why it is cancelled. The reason stays in the history.') }]; }
    setLock(d) { if (d && !isDate(d)) no('That date does not exist.'); if (d && d > today()) no('The lock can\'t be in the future.'); return ['lock.set', { until: d || '' }]; }
    history(id) { return this.events.filter(v => v.data?.id === id); }

    // ---------- from entries to accounts: each gives lines that add up to zero. Debit is plus.
    figures(e) { return figures(this.company, e); }
    posts(e) {
      let p = this._posts.get(e.id); if (p && p.of === e) return p.l; const l = [], add = (account, amount) => { if (amount) l.push({ account, amount }); };
      if (DOCS.includes(e.type)) {
        const f = this.figures(e), s = e.type === 'sale' || e.type === 'purchase_return' ? 1 : -1, buying = e.type.startsWith('purchase'); add(e.party, s * f.total);
        for (const x of f.lines) { const mine = buying && !x.claim; add(x.account, -s * (x.taxable + (mine ? x.tax : 0))); for (const t of ['cgst', 'sgst', 'igst']) { if (buying) { if (!mine) add('in_' + t, -s * x[t]); if (e.rcm) add('rcm_' + t, s * x[t]); } else if (!e.rcm) add('out_' + t, -s * x[t]); } }
        add('round', -s * f.round);
      } else if (e.type === 'receipt' || e.type === 'payment') { const s = e.type === 'receipt' ? 1 : -1; let t = 0; for (const x of e.lines) { t += x.amount; add(x.account, -s * x.amount); } add(e.money, s * t); }
      else if (e.type === 'transfer') { add(e.money, -e.amount); add(e.to, e.amount); } else if (e.type === 'journal') for (const x of e.lines) add(x.account, (x.dr || 0) - (x.cr || 0));
      this._posts.set(e.id, { of: e, l }); return l;
    }
    total(e) { return DOCS.includes(e.type) ? this.figures(e).total : e.type === 'transfer' ? e.amount : e.type === 'journal' ? e.lines.reduce((s, l) => s + (l.dr || 0), 0) : e.type === 'stock' ? 0 : e.lines.reduce((s, l) => s + l.amount, 0); }
    /** Balance of every account at the end of a day. With from: only what moved since then. */
    balances(to, from) { const b = new Map(); for (const a of this.accounts.values()) b.set(a.id, !from || from <= this.company.start ? a.opening || 0 : 0); for (const e of this.list()) { if (e.date > to) break; if (from && e.date < from) continue; for (const p of this.posts(e)) b.set(p.account, (b.get(p.account) || 0) + p.amount); } return b; }
    openStock() { let t = 0; for (const i of this.items.values()) t += i.openValue || 0; return t; }
    openingGap() { let t = this.openStock(); for (const a of this.accounts.values()) t += a.opening || 0; return t; }

    // ---------- stock, at the moving average cost
    stock(to, watch) {
      const s = new Map(); for (const i of this.items.values()) if (!i.service) s.set(i.id, { item: i, qty: i.openQty || 0, value: i.openValue || 0, avg: i.openQty ? (i.openValue || 0) / i.openQty : 0, inQty: 0, inValue: 0, outQty: 0, outValue: 0, below: false });
      const go = (e, id, q, cost) => { // cost: whole paise for what came in or went back, or nothing for the average
        const x = s.get(id); if (!x) return; const b4 = x.qty; let v;
        if (q > 0) { v = cost ?? Math.round(q * x.avg); x.inQty += q; x.inValue += v; x.qty += q; if (b4 >= 0) x.value += v; else x.value = x.qty > 0 ? Math.round(v * x.qty / q) : 0; if (v || cost !== undefined) x.avg = x.qty > 0 && b4 >= 0 ? x.value / x.qty : v / q; }
        else { q = -q; v = b4 >= q ? (b4 === q ? x.value : Math.min(x.value, cost ?? Math.round(q * x.avg))) : x.value; x.qty -= q; x.value -= v; x.outQty += q; if (x.qty > 0) x.avg = x.value / x.qty; else if (x.qty < 0) x.below = true; }
        if (watch && watch.id === id) watch.rows.push({ entry: e, in: q > 0 && x.qty > b4 ? x.qty - b4 : 0, out: x.qty < b4 ? b4 - x.qty : 0, value: v, qty: x.qty, left: x.value });
      };
      for (const e of this.list()) { if (e.date > to) break;
        if (e.type === 'stock') for (const l of e.lines) go(e, l.item, l.qty, l.qty > 0 && l.price !== undefined ? mulDiv(l.qty, l.price, 100000) : undefined);
        else if (DOCS.includes(e.type)) { const f = this.figures(e), out = e.type === 'sale' || e.type === 'purchase_return'; for (const l of f.lines) if (l.item && !this.items.get(l.item)?.service) go(e, l.item, out ? -l.qty : l.qty, e.type.startsWith('purchase') ? l.taxable + (l.claim ? 0 : l.tax) : undefined); } }
      for (const x of s.values()) x.outValue = (x.item.openValue || 0) + x.inValue - x.value; return s;
    }
    stockValue(to) { let k = this._stock || (this._stock = new Map()); if (k.has(to)) return k.get(to); let t = 0; if (to < this.company.start) t = this.openStock(); else for (const x of this.stock(to).values()) t += x.value; k.set(to, t); return t; }
    warnStock(e, warn) { if (!['sale', 'purchase_return', 'stock'].includes(e.type)) return; const old = this.entries.get(e.id), s = this.stock(e.date), need = new Map(); for (const l of e.lines) if (l.item && !this.items.get(l.item).service) need.set(l.item, (need.get(l.item) || 0) + (e.type === 'stock' ? -l.qty : l.qty)); if (old && old.date <= e.date) for (const l of old.lines) if (l.item && need.has(l.item)) need.set(l.item, need.get(l.item) - (e.type === 'stock' ? -l.qty : l.qty)); for (const [id, n] of need) { const x = s.get(id); if (x && n > 0 && x.qty - n < 0) warn.push(`${x.item.name}: only ${showQty(x.qty)} in stock on that date, so it goes below zero.`); } }

    // ---------- the statements
    profitUpTo(d) { if (d < this.company.start) return 0; const b = this.balances(d); let t = this.stockValue(d) - this.openStock(); for (const a of this.accounts.values()) if (['income', 'expense'].includes(GROUPS[a.group][1])) t -= b.get(a.id); return t; }
    trial(to) {
      const ys = yearStart(to), first = ys <= this.company.start, all = this.balances(to), moved = this.balances(to, ys), rows = []; let dr = 0, cr = 0; const add = (name, group, v, id) => { if (!v) return; rows.push({ id, name, group, dr: v > 0 ? v : 0, cr: v < 0 ? -v : 0 }); if (v > 0) dr += v; else cr -= v; };
      for (const [k, [, nat]] of Object.entries(GROUPS)) for (const a of this.accountsIn(k)) add(a.name, k, (nat === 'income' || nat === 'expense' ? moved : all).get(a.id), a.id);
      const before = addDays(ys, -1); add(first ? 'Opening stock' : 'Stock at the start of the year', 'stock', first ? this.openStock() : this.stockValue(before)); if (!first) add('Profit from earlier years', 'capital', -this.profitUpTo(before)); add('Opening balances that don\'t match yet', 'gap', -this.openingGap());
      return { to, from: first ? this.company.start : ys, rows, dr, cr };
    }
    accountsIn(k) { return [...this.accounts.values()].filter(a => a.group === k).sort((a, b) => a.name.localeCompare(b.name)); }
    profit(from, to) {
      if (from < this.company.start) from = this.company.start; const m = this.balances(to, from), sec = k => { const rows = this.accountsIn(k).map(a => ({ id: a.id, name: a.name, amount: GROUPS[k][1] === 'income' ? -m.get(a.id) : m.get(a.id) })).filter(r => r.amount); return { name: GROUPS[k][0], rows, total: rows.reduce((s, r) => s + r.amount, 0) }; };
      const o = { from, to, sales: sec('sales'), otherincome: sec('otherincome'), purchases: sec('purchases'), direct: sec('direct'), running: sec('running'), openStock: from <= this.company.start ? this.openStock() : this.stockValue(addDays(from, -1)), closeStock: this.stockValue(to) };
      o.cost = o.openStock + o.purchases.total + o.direct.total - o.closeStock; o.gross = o.sales.total - o.cost; o.net = o.gross + o.otherincome.total - o.running.total; return o;
    }
    balanceSheet(to) {
      const b = this.balances(to), own = [], owe = [], add = (l, k, name, rows) => { rows = rows.filter(r => r.amount); if (rows.length) l.push({ key: k, name, rows, total: rows.reduce((s, r) => s + r.amount, 0) }); };
      for (const [k, [name, nat]] of Object.entries(GROUPS)) { const r = this.accountsIn(k).map(a => ({ id: a.id, name: a.name, amount: nat === 'asset' ? b.get(a.id) : -b.get(a.id) })); if (nat === 'asset') add(own, k, name, r); else if (nat === 'liability') add(owe, k, name, r); }
      add(own, 'stock', 'Stock', [{ name: 'Goods in stock', amount: this.stockValue(to) }]); const ys = yearStart(to), prior = this.profitUpTo(addDays(ys, -1)), now = this.profitUpTo(to) - prior;
      add(owe, 'profit', 'Profit', [{ name: 'Profit from earlier years', amount: prior }, { name: now < 0 ? 'Loss this year' : 'Profit this year', amount: now }]); add(owe, 'gap', 'To be put right', [{ name: 'Opening balances that don\'t match yet', amount: this.openingGap() }]);
      const sum = l => l.reduce((s, x) => s + x.total, 0); return { to, own, owe, ownTotal: sum(own), oweTotal: sum(owe) };
    }
    ledger(id, from, to) {
      const a = this.account(id), b0 = from <= this.company.start ? a.opening || 0 : this.balances(addDays(from, -1)).get(id), rows = []; let bal = b0, dr = 0, cr = 0;
      for (const e of this.list()) { if (e.date > to) break; if (e.date < from) continue; let v = 0; const other = new Set(); for (const p of this.posts(e)) if (p.account === id) v += p.amount; else other.add(p.account); if (!v && !this.posts(e).some(p => p.account === id)) continue; bal += v; if (v > 0) dr += v; else cr -= v; rows.push({ entry: e, dr: v > 0 ? v : 0, cr: v < 0 ? -v : 0, balance: bal, others: [...other].map(o => this.accounts.get(o)?.name) }); }
      return { account: a, from, to, opening: b0, rows, dr, cr, closing: bal };
    }

    // ---------- who owes what
    side(e) { return { sale: 1, purchase_return: 1, purchase: -1, sale_return: -1 }[e.type]; }
    settled(to = '9999-12-31', except) { const m = new Map(), add = (k, v) => m.set(k, (m.get(k) || 0) + v); for (const e of this.list()) { if (e.date > to || e.id === except) continue; for (const s of e.settle || []) add(s.entry, s.amount); if (e.of && this.entries.get(e.of) && !this.entries.get(e.of).cancelled) { const t = this.figures(e).total, o = this.figures(this.entries.get(e.of)).total; add(e.of, Math.min(t, o)); add(e.id, Math.min(t, o)); } } return m; }
    openAmount(id, except) { const s = this.settled(undefined, except).get(id) || 0, t = /^open:/.test(id) ? Math.abs(this.account(id.slice(5)).opening || 0) : this.figures(this.entry(id)).total; return Math.max(0, t - s); }
    /** Bills still open for one person: what money in (receipt) or money out (payment) can be put against. */
    openBills(party, type, except) { const want = type === 'receipt' ? 1 : -1, s = this.settled(undefined, except), l = [], a = this.account(party); if (Math.sign(a.opening || 0) === want) l.push({ entry: 'open:' + a.id, no: 'Opening balance', date: this.company.start, total: Math.abs(a.opening) }); for (const e of this.list()) if (e.party === party && this.side(e) === want) l.push({ entry: e.id, no: e.no, ref: e.ref, date: e.date, due: e.due, total: this.figures(e).total }); return l.map(b => ({ ...b, open: Math.max(0, b.total - (s.get(b.entry) || 0)) })).filter(b => b.open > 0); }
    outstanding(group, to) {
      const want = group === 'customers' ? 1 : -1, bal = this.balances(to), s = this.settled(to), by = new Map(); for (const a of this.accountsIn(group)) by.set(a.id, { account: a, balance: want * bal.get(a.id), bills: [], buckets: [0, 0, 0, 0, 0], open: 0 });
      const put = (id, b) => { const p = by.get(id); if (!p || b.open <= 0) return; b.late = Math.max(0, days(b.due || b.date, to)); p.bills.push(b); p.open += b.open; p.buckets[b.late === 0 ? 0 : b.late <= 30 ? 1 : b.late <= 60 ? 2 : b.late <= 90 ? 3 : 4] += b.open; };
      for (const p of by.values()) if (Math.sign(p.account.opening || 0) === want) { const id = 'open:' + p.account.id; put(p.account.id, { entry: id, no: 'Opening balance', date: this.company.start, total: Math.abs(p.account.opening), open: Math.abs(p.account.opening) - (s.get(id) || 0) }); }
      for (const e of this.list()) if (e.date <= to && this.side(e) === want && by.has(e.party)) { const t = this.figures(e).total; put(e.party, { entry: e.id, no: e.no, ref: e.ref, date: e.date, due: e.due, total: t, open: t - (s.get(e.id) || 0) }); }
      const rows = [...by.values()].map(p => ({ ...p, unmatched: p.open - p.balance })).filter(p => p.balance || p.open); return { group, to, rows, balance: rows.reduce((t, p) => t + p.balance, 0), buckets: [0, 1, 2, 3, 4].map(i => rows.reduce((t, p) => t + p.buckets[i], 0)) };
    }

    // ---------- GST for a period. A working paper: it files nothing.
    gst(from, to) {
      const c = this.company, zero = () => ({ taxable: 0, cgst: 0, sgst: 0, igst: 0, tax: 0 }), plus = (a, b, s = 1) => { for (const k of ['taxable', 'cgst', 'sgst', 'igst', 'tax']) a[k] += s * b[k]; return a; }, o = { from, to, b2b: [], big: [], small: [], abroad: [], notes: [], hsn: [], documents: [], out: { taxable: zero(), zeroRated: zero(), exempt: zero(), nongst: zero(), rcm: zero() }, in: { claim: zero(), noclaim: zero(), rcm: zero(), rcmClaim: zero(), none: zero() }, missingHsn: 0 }, small = new Map(), hsn = new Map();
      for (const e of this.list()) {
        if (e.date > to) break; if (e.date < from || !DOCS.includes(e.type)) continue; const f = this.figures(e), back = e.type.endsWith('_return'), s = back ? -1 : 1;
        if (e.type.startsWith('sale')) {
          const row = { entry: e, no: e.no, date: e.date, name: e.buyer?.name || 'Cash sale', gstin: e.buyer?.gstin || '', pos: e.pos, total: f.total, rcm: !!e.rcm, rates: f.rates, taxable: f.taxable, cgst: f.cgst, sgst: f.sgst, igst: f.igst, tax: f.tax }, taxed = f.rates.filter(r => r.kind === 'taxable'), of = e.of && this.entries.get(e.of), interBig = !row.gstin && f.mode === 'igst' && (of ? this.figures(of).total : f.total) > 10000000; if (of) row.of = of.no, row.ofDate = of.date;
          if (e.supply) { if (!back) o.abroad.push({ ...row, supply: e.supply }); } else if (row.gstin) { if (!back && taxed.length) o.b2b.push(row); } else if (interBig) { if (!back) o.big.push(row); } else for (const r of taxed) { const k = e.pos + '|' + r.rate, x = small.get(k) || { pos: e.pos, rate: r.rate, ...zero() }; small.set(k, plus(x, r, s)); } if (back && (row.gstin || interBig || e.supply)) o.notes.push(row);
          for (const l of f.lines) { plus(e.supply && l.kind === 'taxable' ? o.out.zeroRated : e.rcm ? o.out.rcm : l.kind === 'taxable' ? o.out.taxable : l.kind === 'nongst' ? o.out.nongst : o.out.exempt, l, s); if (l.kind === 'nongst') continue; const who = row.gstin ? 'B2B' : 'B2C', k = [who, l.hsn || '', l.unit || 'OTH', l.rate].join('|'), h = hsn.get(k) || { who, hsn: l.hsn || '', unit: l.unit || 'OTH', rate: l.rate, name: l.text, qty: 0, total: 0, ...zero() }; h.qty += s * l.qty; h.total += s * (l.taxable + l.tax); hsn.set(k, plus(h, l, s)); if (!l.hsn) o.missingHsn++; }
        } else for (const l of f.lines) { if (e.rcm) { plus(o.in.rcm, l, s); if (l.claim) plus(o.in.rcmClaim, l, s); } else plus(!l.tax ? o.in.none : l.claim ? o.in.claim : o.in.noclaim, l, s); }
      }
      o.small = [...small.values()].sort((a, b) => a.pos.localeCompare(b.pos) || a.rate - b.rate); o.hsn = [...hsn.values()].sort((a, b) => a.who.localeCompare(b.who) || a.hsn.localeCompare(b.hsn) || a.rate - b.rate);
      for (const t of ['sale', 'sale_return', 'purchase_return']) { const l = this.every().filter(e => e.type === t && e.date >= from && e.date <= to); if (l.length) { const n = l.map(e => e.no).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })); o.documents.push({ name: TYPES[t][0], from: n[0], to: n[n.length - 1], count: n.length, cancelled: l.filter(e => e.cancelled).length }); } }
      const b = this.balances(to), v = k => b.get(k) || 0; o.setoff = setoff({ igst: -v('out_igst'), cgst: -v('out_cgst'), sgst: -v('out_sgst') }, { igst: v('in_igst'), cgst: v('in_cgst'), sgst: v('in_sgst') }); o.rcmDue = { igst: -v('rcm_igst'), cgst: -v('rcm_cgst'), sgst: -v('rcm_sgst') }; o.half = UT.includes(c.state) ? 'UTGST' : 'SGST'; return o;
    }
    setoffEntry(to) { const s = this.gst(yearStart(to) < this.company.start ? this.company.start : yearStart(to), to).setoff, lines = []; for (const t of ['igst', 'cgst', 'sgst']) if (s.covered[t]) lines.push({ account: 'out_' + t, dr: s.covered[t] }); for (const t of ['igst', 'cgst', 'sgst']) if (s.used[t]) lines.push({ account: 'in_' + t, cr: s.used[t] }); if (!lines.length) no('There is no credit to use against GST on sales.'); return { type: 'journal', date: to, lines, setoff: to, note: 'GST credit used against GST on sales up to ' + to }; }

    // ---------- does it all hold together?
    check() {
      const l = [], say = (ok, t) => l.push({ ok, text: t }); let same = true; try { const b = Books.read(this.write()); same = b.last === this.last && b.entries.size === this.entries.size; } catch (x) { same = false; } say(same, same ? `The change history is whole: ${this.events.length} changes, none altered.` : 'The change history does not fit together.');
      const odd = this.list().filter(e => this.posts(e).reduce((s, p) => s + p.amount, 0)); say(!odd.length, odd.length ? `Debits and credits differ in ${odd.map(e => e.no).join(', ')}.` : `Debits equal credits in all ${this.list().length} entries.`);
      const ds = new Set([today()]); for (const e of this.list()) ds.add(e.date.slice(0, 7) + '-31'); let bad = []; for (const d of ds) { const x = /-31$/.test(d) && !isDate(d) ? addDays(d.slice(0, 7) + '-28', 4).slice(0, 8) + '01' : d, at = x === d ? d : addDays(x, -1), s = this.balanceSheet(at), t = this.trial(at); if (s.ownTotal !== s.oweTotal || t.dr !== t.cr) bad.push(at); } say(!bad.length, bad.length ? `The balance sheet does not balance on ${bad.join(', ')}.` : 'The trial balance and the balance sheet balance at every month end and today.');
      const gap = this.openingGap(); say(!gap, gap ? `The opening balances differ by ${money(Math.abs(gap))}. Something is missing on the ${gap > 0 ? 'credit' : 'debit'} side.` : 'The opening balances match.'); const low = [...this.stock('9999-12-31').values()].filter(x => x.below); say(!low.length, low.length ? `Stock went below zero for ${low.map(x => x.item.name).join(', ')}.` : 'No stock went below zero.');
      const holes = []; for (const t of ['sale', 'sale_return']) { const by = new Map(); for (const e of this.entries.values()) if (e.type === t) { const m = /^(.*?)(\d+)(\/\d\d-\d\d)?$/.exec(e.no); if (m) { const k = m[1] + '|' + (m[3] || '') + '|' + yearOf(e.date); (by.get(k) || by.set(k, []).get(k)).push(+m[2]); } } for (const [k, n] of by) { n.sort((a, b) => a - b); for (let i = 1; i < n.length; i++) if (n[i] > n[i - 1] + 1 && holes.length < 5) holes.push(`${k.split('|')[0]}${n[i - 1]} and ${n[i]}`); } } say(!holes.length, holes.length ? `Numbers are missing between ${holes.join(', ')}.` : 'Invoice and credit note numbers follow on without a gap.');
      return { ok: l.every(x => x.ok), lines: l };
    }
  }

  /** Credit against tax on sales, in the order of rule 88A: all IGST credit first (IGST, then CGST and SGST), then CGST and SGST credit against their own tax, then against IGST. Never CGST against SGST. */
  function setoff(due, credit) {
    const d = {}, c = {}, ways = [], used = { igst: 0, cgst: 0, sgst: 0 }, covered = { igst: 0, cgst: 0, sgst: 0 }; for (const k of ['igst', 'cgst', 'sgst']) { d[k] = Math.max(0, due[k]); c[k] = Math.max(0, credit[k]); }
    const start = { due: { ...d }, credit: { ...c } }, use = (from, to, most = Infinity) => { const v = Math.min(c[from], d[to], most); if (v > 0) { c[from] -= v; d[to] -= v; used[from] += v; covered[to] += v; const w = ways.find(x => x.from === from && x.to === to); if (w) w.amount += v; else ways.push({ from, to, amount: v }); } };
    use('igst', 'igst'); use('igst', 'cgst', Math.max(0, d.cgst - c.cgst)); use('igst', 'sgst', Math.max(0, d.sgst - c.sgst)); use('igst', 'cgst'); use('igst', 'sgst'); use('cgst', 'cgst'); use('sgst', 'sgst'); use('cgst', 'igst'); use('sgst', 'igst');
    return { ...start, ways, used, covered, pay: d, left: c, payTotal: d.igst + d.cgst + d.sgst };
  }

  const all = { Books, Say, figures, setoff, paise, qty, price, rate, mulDiv, money, showQty, showPrice, showRate, rupees, words, plain, isDate, addDays, days, yearStart, yearEnd, yearOf, yearName, today, STATES, UT, RATES, OLD_RATES, UNITS, GROUPS, TYPES, DOCS, SUPPLY, KINDS, gstinSays, gstinCheck, sha };
  g.BooksKit = all; if (typeof module !== 'undefined') module.exports = all;
})(typeof window !== 'undefined' ? window : globalThis);
