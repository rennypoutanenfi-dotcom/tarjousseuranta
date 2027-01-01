// Sudokun ja pasianssin yhteiset apurit: haku, tallennus, kello, satunnaisluvut ja ikkunat
export const $ = (s, j = document) => j.querySelector(s);
export const luo = (tag, o = {}, ...lapset) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(o)) if (k.startsWith('on')) e[k] = v; else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v); e.append(...lapset.flat().filter(x => x != null && x !== false)); return e; };
export const muisti = nimi => ({ hae(k, o) { try { return JSON.parse(localStorage.getItem(`${nimi}.${k}`)) ?? o; } catch { return o; } }, pane(k, v) { try { localStorage.setItem(`${nimi}.${k}`, JSON.stringify(v)); } catch { /* yksityinen selaus: peli toimii ilman tallennusta */ } } });
export const aika = s => { const t = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, l = String(Math.floor(s % 60)).padStart(2, '0'); return t ? `${t}:${String(m).padStart(2, '0')}:${l}` : `${m}:${l}`; };
export const pvm = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const edellinen = p => { const [v, k, d] = p.split('-').map(Number); return pvm(new Date(v, k - 1, d - 1, 12)); };
export const siemen = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const sekoita = (l, r) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
export const rauhallinen = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
// Ikkuna sulkeutuu napista, jossa on data-sulje, tai taustaa napauttamalla
export const ikkuna = (d, sulkeutui) => { d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-sulje]')) d.close(); }); if (sulkeutui) d.addEventListener('close', sulkeutui); return () => { if (!d.open) d.showModal(); d.scrollTop = 0; }; };
