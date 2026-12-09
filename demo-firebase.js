// Firebase FALSO para testar o bolão localmente (abra index.html?demo=1).
// Os dados ficam só no localStorage deste navegador: nada é enviado ao Firebase real.
// Para voltar aos dados de exemplo: index.html?demo=reset
// Atenção: as regras de segurança do Firebase NÃO são simuladas aqui.

const KEY = 'bolao_demo_db_v1';
const ADMIN_UID = 'rGJbVzuhLnYfuEgdToE1UYOFHpo1';
const clone = (v) => (v === undefined || v === null) ? null : JSON.parse(JSON.stringify(v));
const partes = (p) => String(p || '').split('/').filter(Boolean);

function semente() {
  const agora = Date.now();
  const iso = (min) => new Date(agora - min * 60000).toISOString();
  const p = (nome, jogos, extra) => ({ nome, jogos, pago: 0, status: 'pendente', data: iso(30), ...extra });
  const part = {
    pAna: p('Ana Souza', ['01 - 02 - 03 - 04 - 05 - 06', '10 - 20 - 30 - 40 - 50 - 60', '07 - 17 - 27 - 37 - 47 - 57'], { pago: 20, status: 'pago', codigo: 'ANA234' }),
    pMaria: p('Maria Lima', ['01 - 02 - 03 - 04 - 05 - 07', '11 - 12 - 13 - 14 - 15 - 16', '21 - 22 - 23 - 24 - 25 - 26'], { codigo: 'MAR234', lote: 'DEMOLOTE1', loteCent: 7 }),
    pJoao: p('João Lima', ['01 - 02 - 03 - 04 - 09 - 10', '31 - 32 - 33 - 34 - 35 - 36', '41 - 42 - 43 - 44 - 45 - 46'], { codigo: 'JOA234', lote: 'DEMOLOTE1', loteCent: 7 }),
    pCarlos: p('Carlos Dias', ['01 - 02 - 03 - 08 - 09 - 10', '51 - 52 - 53 - 54 - 55 - 56', '08 - 18 - 28 - 38 - 48 - 58'], { codigo: 'CAR234', lote: 'DEMOLOTE2', loteCent: 0 })
  };
  const consulta = {};
  Object.values(part).forEach((x) => { consulta[x.codigo] = { nome: x.nome, jogos: x.jogos, pago: x.pago, status: x.status, data: x.data }; });
  return { bolao: { participantes: part, consulta, caixa: { c1: { tipo: 'entrada', desc: 'Pagamento - Ana Souza', valor: 20, data: iso(25) } }, custoJogos: 0 } };
}

let tree;
try { tree = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { tree = null; }
if (!tree || new URLSearchParams(location.search).get('demo') === 'reset') {
  tree = semente(); salvar();
  // evita zerar os dados de novo a cada recarregamento da página
  try { const u = new URL(location.href); u.searchParams.set('demo', '1'); history.replaceState(null, '', u); } catch (e) { /* ignore */ }
}

function salvar() { try { localStorage.setItem(KEY, JSON.stringify(tree)); } catch (e) { /* sem persistência */ } }
function ler(path) {
  let n = tree;
  for (const k of partes(path)) { if (n === null || typeof n !== 'object' || !(k in n)) return null; n = n[k]; }
  return clone(n);
}
function limpar(n) {
  if (!n || typeof n !== 'object' || Array.isArray(n)) return;
  Object.keys(n).forEach((k) => { limpar(n[k]); if (n[k] && typeof n[k] === 'object' && !Array.isArray(n[k]) && !Object.keys(n[k]).length) delete n[k]; });
}
function gravar(path, val) {
  const ks = partes(path);
  if (!ks.length) { tree = clone(val) || {}; return; }
  let n = tree;
  for (let i = 0; i < ks.length - 1; i++) { if (n[ks[i]] === null || typeof n[ks[i]] !== 'object') n[ks[i]] = {}; n = n[ks[i]]; }
  if (val === null || val === undefined) delete n[ks[ks.length - 1]]; else n[ks[ks.length - 1]] = clone(val);
  limpar(tree);
}

const ouvintes = new Set();
function avisar() { ouvintes.forEach((o) => setTimeout(o, 0)); }
const snap = (v) => ({ val: () => clone(v), exists: () => v !== null && v !== undefined });

export function initializeApp() { return {}; }
export function getDatabase() { return {}; }
export function ref(_db, path) { const ks = partes(path); return { path: ks.join('/'), key: ks.length ? ks[ks.length - 1] : null }; }
let contador = 0;
export function push(r) {
  const key = '-D' + Date.now().toString(36).padStart(9, '0') + (contador++).toString(36).padStart(3, '0');
  return ref(null, (r.path ? r.path + '/' : '') + key);
}
export function onValue(r, cb, erro) {
  let ultimo;
  const ouvinte = () => {
    try {
      const v = ler(r.path); const s = JSON.stringify(v);
      if (s === ultimo) return; ultimo = s; cb(snap(v));
    } catch (e) { if (erro) erro(e); else console.error(e); }
  };
  ouvintes.add(ouvinte); setTimeout(ouvinte, 0);
  return () => ouvintes.delete(ouvinte);
}
export async function get(r) { return snap(ler(r.path)); }
export async function set(r, val) { gravar(r.path, val); salvar(); avisar(); }
export async function update(r, obj) {
  Object.entries(obj || {}).forEach(([k, v]) => gravar((r.path ? r.path + '/' : '') + k, v));
  salvar(); avisar();
}

const authObj = { currentUser: null };
const authOuvintes = new Set();
try { const u = sessionStorage.getItem('bolao_demo_user'); if (u) authObj.currentUser = JSON.parse(u); } catch (e) { /* ignore */ }
export function getAuth() { return authObj; }
export const browserSessionPersistence = {};
export async function setPersistence() {}
export function onAuthStateChanged(a, cb) {
  authOuvintes.add(cb); setTimeout(() => cb(a.currentUser), 0);
  return () => authOuvintes.delete(cb);
}
export async function signInWithEmailAndPassword(a, email) {
  a.currentUser = { uid: ADMIN_UID, email: email || 'demo@local' };
  try { sessionStorage.setItem('bolao_demo_user', JSON.stringify(a.currentUser)); } catch (e) { /* ignore */ }
  authOuvintes.forEach((o) => o(a.currentUser));
  return { user: a.currentUser };
}
export async function signOut(a) {
  a.currentUser = null;
  try { sessionStorage.removeItem('bolao_demo_user'); } catch (e) { /* ignore */ }
  authOuvintes.forEach((o) => o(null));
}
