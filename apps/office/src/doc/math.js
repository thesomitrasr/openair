// Shows the formulas of Word files (OMML) with the browser's own math (MathML). They stay in the file as they are. Own work of Timidlly.
import { kids, kid, at, esc } from '../xml.js';
const OPS = /^[+\-−±×÷·*/=<>≤≥≠≈≡→←↔∈∉⊂⊆∪∩∧∨¬∀∃,;:|!()[\]{}…∘∗∼≅∝⋅]$/;
const text = (r) => kids(r, 't').map((t) => t.textContent).join('');
const row = (s) => `<mrow>${s}</mrow>`, all = (e) => kids(e).map(one).join(''), part = (e, n) => row(all(kid(e, n)));
function run(r) { const plain = at(kid(r, 'rPr', 'sty'), 'val') === 'p' || kid(r, 'rPr', 'nor'); let s = ''; for (const m of text(r).match(/\d+(?:\.\d+)?|[A-Za-z]{2,}(?=\b)|\s+|./gu) || []) { if (/^\s+$/.test(m)) s += '<mspace width="0.25em"/>'; else if (/^\d/.test(m)) s += `<mn>${m}</mn>`; else if (OPS.test(m)) s += `<mo${/[()[\]{}|]/.test(m) ? ' stretchy="false"' : ''}>${esc(m)}</mo>`; else if (m.length > 1 && !plain) s += [...m].map((c) => `<mi>${c}</mi>`).join(''); else s += `<mi${plain ? ' mathvariant="normal"' : ''}>${esc(m)}</mi>`; } return s; }
function one(e) {
  const v = (p, n, d) => at(kid(e, p, n), 'val') ?? d; switch (e.localName) {
    case 'r': return run(e); case 'oMath': return row(all(e)); case 'oMathPara': return kids(e, 'oMath').map(one).join('');
    case 'f': { const t = v('fPr', 'type', 'bar'); return t === 'lin' ? part(e, 'num') + '<mo>/</mo>' + part(e, 'den') : `<mfrac${t === 'noBar' ? ' linethickness="0"' : ''}>${part(e, 'num')}${part(e, 'den')}</mfrac>`; }
    case 'sSup': return `<msup>${part(e, 'e')}${part(e, 'sup')}</msup>`; case 'sSub': return `<msub>${part(e, 'e')}${part(e, 'sub')}</msub>`; case 'sSubSup': return `<msubsup>${part(e, 'e')}${part(e, 'sub')}${part(e, 'sup')}</msubsup>`; case 'sPre': return `<mmultiscripts>${part(e, 'e')}<mprescripts/>${part(e, 'sub')}${part(e, 'sup')}</mmultiscripts>`;
    case 'rad': return kid(e, 'deg')?.children.length && at(kid(e, 'radPr', 'degHide'), 'val') !== '1' ? `<mroot>${part(e, 'e')}${part(e, 'deg')}</mroot>` : `<msqrt>${part(e, 'e')}</msqrt>`;
    case 'nary': { const c = v('naryPr', 'chr', '∫'), l = v('naryPr', 'limLoc', c === '∫' ? 'subSup' : 'undOvr'), t = l === 'undOvr' ? 'munderover' : 'msubsup'; return `<${t}><mo largeop="true">${esc(c)}</mo>${part(e, 'sub')}${part(e, 'sup')}</${t}>${part(e, 'e')}`; }
    case 'd': { const a = v('dPr', 'begChr', '('), b = v('dPr', 'endChr', ')'), s = v('dPr', 'sepChr', '|'); return `<mrow>${a ? `<mo stretchy="true">${esc(a)}</mo>` : ''}${kids(e, 'e').map((q) => row(all(q))).join(`<mo>${esc(s)}</mo>`)}${b ? `<mo stretchy="true">${esc(b)}</mo>` : ''}</mrow>`; }
    case 'm': return `<mtable>${kids(e, 'mr').map((r) => `<mtr>${kids(r, 'e').map((q) => `<mtd>${row(all(q))}</mtd>`).join('')}</mtr>`).join('')}</mtable>`; case 'eqArr': return `<mtable>${kids(e, 'e').map((q) => `<mtr><mtd>${row(all(q))}</mtd></mtr>`).join('')}</mtable>`;
    case 'func': return part(e, 'fName') + '<mspace width="0.15em"/>' + part(e, 'e'); case 'limLow': return `<munder>${part(e, 'e')}${part(e, 'lim')}</munder>`; case 'limUpp': return `<mover>${part(e, 'e')}${part(e, 'lim')}</mover>`;
    case 'acc': return `<mover accent="true">${part(e, 'e')}<mo>${esc(v('accPr', 'chr', '̂'))}</mo></mover>`; case 'bar': return v('barPr', 'pos', 'bot') === 'top' ? `<mover>${part(e, 'e')}<mo>¯</mo></mover>` : `<munder>${part(e, 'e')}<mo>_</mo></munder>`; case 'groupChr': return `<munder>${part(e, 'e')}<mo>${esc(v('groupChrPr', 'chr', '⏟'))}</mo></munder>`; case 'phant': return `<mphantom>${part(e, 'e')}</mphantom>`; case 'box': case 'borderBox': return part(e, 'e');
    default: return /Pr$/.test(e.localName) ? '' : all(e);
  }
}
export const mathml = (e) => `<math xmlns="http://www.w3.org/1998/Math/MathML"${e.localName === 'oMathPara' ? ' display="block"' : ''}>${one(e)}</math>`;
export const mathText = (e) => [...e.getElementsByTagNameNS('*', 't')].map((t) => t.textContent).join('');
