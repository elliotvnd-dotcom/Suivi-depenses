/* Pont privé entre l'application et la banque (Enable Banking, lecture seule). N'enregistre et n'affiche aucune opération. */
import { createSign, createPrivateKey, createHash, timingSafeEqual } from 'node:crypto';

const APP = 'https://elliotvnd-dotcom.github.io/Suivi-depenses/';
const BASE = process.env.EB_BASE || 'https://api.enablebanking.com';
const BANQUE = /boursorama|boursobank/i;

class Refus extends Error { constructor(statut, code, message) { super(message); this.statut = statut; this.code = code; } }
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const empreinte = s => createHash('sha256').update(String(s)).digest();

function autorise(req) {
  const attendu = process.env.CODE_ACCES || '';
  if (attendu.length < 20 || !process.env.ENABLE_APP_ID || !process.env.ENABLE_CLE) throw new Refus(503, 'REGLAGES', 'Le serveur n’est pas fini de régler : vérifie les trois variables dans Vercel.');
  if (!timingSafeEqual(empreinte(req.headers.get('x-code') || ''), empreinte(attendu))) throw new Refus(401, 'CODE', 'Code d’accès incorrect.');
}
/* Relit la clé même si le collage a supprimé les retours à la ligne ou les lignes BEGIN et END */
function clePrivee() {
  const brut = process.env.ENABLE_CLE.replace(/\\[rn]/g, '\n'), type = brut.match(/-+\s*BEGIN ([A-Z ]+?)\s*-+/)?.[1] || '';
  if (/CERTIFICATE|PUBLIC/.test(type)) throw new Refus(503, 'CLE', 'ENABLE_CLE contient un certificat ou une clé publique. Il faut la clé privée, le fichier .pem téléchargé à la création de l’application.');
  const der = Buffer.from(brut.replace(/-+\s*(BEGIN|END)[A-Z ]*-+/g, '').replace(/[^A-Za-z0-9+/=]/g, ''), 'base64');
  for (const t of ['pkcs8', 'pkcs1']) try { return createPrivateKey({ key: der, format: 'der', type: t }); } catch {}
  throw new Refus(503, 'CLE', der.length < 600 ? 'La clé ENABLE_CLE est incomplète : colle tout le contenu du fichier .pem.' : 'La clé ENABLE_CLE est illisible : recopie tout le contenu du fichier .pem.');
}
function jeton() {
  const t = Math.floor(Date.now() / 1000), id = process.env.ENABLE_APP_ID.trim();
  const corps = `${b64({ typ: 'JWT', alg: 'RS256', kid: id })}.${b64({ iss: 'enablebanking.com', aud: 'api.enablebanking.com', iat: t - 5, exp: t + 600 })}`;
  return `${corps}.${createSign('RSA-SHA256').update(corps).sign(clePrivee(), 'base64url')}`;
}
async function banque(chemin, corps, psu) {
  const r = await fetch(BASE + chemin, { method: corps ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + jeton(), ...(corps ? { 'Content-Type': 'application/json' } : {}), ...psu }, body: corps ? JSON.stringify(corps) : undefined, signal: AbortSignal.timeout(45000) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Refus(502, String(d.error || r.status).slice(0, 60), String(d.message || 'La banque n’a pas répondu correctement.').slice(0, 200));
  return d;
}
const uuid = v => { if (!/^[0-9a-f-]{36}$/i.test(v || '')) throw new Refus(400, 'COMPTE', 'Compte inconnu.'); return v; };

const actions = {
  /* Adresse de la page de connexion de la banque */
  async lien({ etat }) {
    if (!/^[\w-]{16,80}$/.test(etat || '')) throw new Refus(400, 'ETAT', 'Demande invalide.');
    const b = (await banque('/aspsps?country=FR')).aspsps?.find(x => BANQUE.test(x.name));
    if (!b) throw new Refus(502, 'BANQUE', 'BoursoBank n’est pas disponible pour le moment.');
    const duree = Math.min(b.maximum_consent_validity || 90 * 86400, 180 * 86400) - 600;
    const r = await banque('/auth', { access: { balances: true, transactions: true, valid_until: new Date(Date.now() + duree * 1000).toISOString() }, aspsp: { name: b.name, country: 'FR' }, state: etat, redirect_url: APP, psu_type: 'personal', language: 'fr' });
    return { url: r.url };
  },
  /* Retour de la banque : comptes avec IBAN seulement (les cartes feraient doublon), sans numéro complet */
  async session({ code }) {
    if (!code || String(code).length > 2000) throw new Refus(400, 'RETOUR', 'Retour de la banque incomplet.');
    const s = await banque('/sessions', { code });
    return { jusqua: s.access?.valid_until, comptes: (s.accounts || []).filter(c => c.uid && c.account_id?.iban).map(c => ({ uid: c.uid, num: (c.account_id?.iban || '').replace(/\s/g, '').slice(-6, -2), nom: String(c.name || c.details || c.product || 'Compte').slice(0, 60) })) };
  },
  /* Opérations comptabilisées d'un compte */
  async operations({ uid, depuis }, req) {
    uuid(uid); if (!/^\d{4}-\d{2}-\d{2}$/.test(depuis || '')) throw new Refus(400, 'DATE', 'Date invalide.');
    const h = n => req.headers.get(n) || '', psu = { 'Psu-Ip-Address': h('x-real-ip') || h('x-forwarded-for').split(',')[0].trim() || '127.0.0.1', 'Psu-User-Agent': h('user-agent') || 'Mozilla/5.0', 'Psu-Referer': APP, 'Psu-Accept': h('accept') || '*/*', 'Psu-Accept-Charset': 'utf-8', 'Psu-Accept-Encoding': 'gzip', 'Psu-Accept-language': h('accept-language') || 'fr-FR' };
    const ops = []; let suite = '';
    for (let page = 0; page < 40; page++) {
      const q = new URLSearchParams({ date_from: depuis, ...(suite ? { continuation_key: suite } : {}) }), d = await banque(`/accounts/${uid}/transactions?${q}`, null, psu);
      for (const t of d.transactions || []) {
        const m = Number(t.transaction_amount?.amount), date = t.booking_date || t.transaction_date || t.value_date;
        if ((t.status && t.status !== 'BOOK') || !m || !date) continue;
        const info = [t.remittance_information].flat().filter(Boolean).join(' ').trim(), tiers = (t.credit_debit_indicator === 'CRDT' ? t.debtor : t.creditor)?.name || '';
        ops.push({ date: date.slice(0, 10), montant: t.credit_debit_indicator === 'DBIT' ? -Math.abs(m) : t.credit_debit_indicator === 'CRDT' ? Math.abs(m) : m, lib: (info || tiers || 'Opération sans libellé').slice(0, 200) });
      }
      suite = d.continuation_key; if (!suite) return { ops };
    }
    throw new Refus(502, 'TROP', 'Trop d’opérations d’un coup : réessaie avec une période plus courte.');
  }
};

export default {
  async fetch(req) {
    const entetes = { 'Access-Control-Allow-Origin': new URL(APP).origin, 'Access-Control-Allow-Headers': 'Content-Type, X-Code', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Max-Age': '86400', Vary: 'Origin', 'Cache-Control': 'no-store' };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: entetes });
    try {
      if (req.method !== 'POST') throw new Refus(405, 'METHODE', 'Le serveur fonctionne. Il ne répond qu’à l’application.');
      autorise(req);
      const d = await req.json().catch(() => ({}));
      if (!Object.hasOwn(actions, d.action)) throw new Refus(400, 'ACTION', 'Demande inconnue.');
      return Response.json(await actions[d.action](d, req), { headers: entetes });
    } catch (e) {
      const r = e instanceof Refus ? e : new Refus(e?.name === 'TimeoutError' ? 504 : 500, e?.name === 'TimeoutError' ? 'DELAI' : 'ERREUR', e?.name === 'TimeoutError' ? 'La banque met trop de temps à répondre. Réessaie.' : 'Le serveur a rencontré une erreur.');
      return Response.json({ code: r.code, erreur: r.message }, { status: r.statut, headers: entetes });
    }
  }
};
