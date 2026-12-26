/* Tout est lu et écrit dans la base IndexedDB de cet appareil. Aucun envoi sur internet. */
const FORMAT='suivi-depenses',CHIFFRE='suivi-depenses-chiffre',CLES=['ops','regles','choix','budgets','objectifs','abos','placements','comptes','reglages'];
const memoire={ops:[],regles:{},choix:{},budgets:{},objectifs:{},abos:{},placements:[],comptes:{},reglages:{},demo:false};
const base=(()=>{let p;const ouvrir=()=>p||(p=new Promise((ok,ko)=>{const r=indexedDB.open('suivi-depenses',1);r.onupgradeneeded=()=>r.result.createObjectStore('donnees');r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();ok(r.result)};r.onerror=()=>{p=null;ko(r.error)}}));
  const tx=async(mode,fn)=>{const d=await ouvrir();return new Promise((ok,ko)=>{const t=d.transaction('donnees',mode);let res;t.oncomplete=()=>ok(res);t.onerror=t.onabort=()=>ko(t.error||new Error('base'));fn(t.objectStore('donnees'),v=>{res=v})})};
  return {lire:()=>tx('readonly',(s,r)=>{const o={};r(o);for(const k of CLES){const q=s.get(k);q.onsuccess=()=>{if(q.result!==undefined)o[k]=q.result}}}),ecrire:o=>tx('readwrite',s=>{for(const k in o)s.put(o[k],k)}),vider:()=>tx('readwrite',s=>s.clear())}})();
/* Écrit d'abord, puis change l'écran : en cas d'échec, rien n'est affiché comme enregistré */
async function garde(o,note=true){if(note&&!memoire.demo)o.reglages={...(o.reglages||memoire.reglages),modifie:Date.now()};if(!memoire.demo)await base.ecrire(o);Object.assign(memoire,o);calcule()}
const idDe=(o,n)=>[o.compte,o.date,o.montant,norme(o.lib),n].join('|');
/* La même opération présente dans deux exports n'est ajoutée qu'une fois ; deux achats identiques le même jour restent deux */
function nouvelles(L){const N=nouvellesId(L);/* Une opération déjà reçue par synchronisation peut avoir un autre libellé dans un export */return N.length&&memoire.ops.some(o=>o.src)?absentes(N,memoire.ops.filter(o=>o.src)):N}
/* Garde les opérations sans équivalent : même compte, même montant, dates à 3 jours près, chaque opération connue ne servant qu'une fois */
function absentes(L,connues){const jr=d=>Date.parse(d)/864e5,G={},pris=new Set();for(const o of connues)(G[o.compte+'|'+o.montant]??=[]).push(o);let R=L;for(const max of [0,1,2,3])R=R.filter(o=>{const c=(G[o.compte+'|'+o.montant]||[]).find(x=>!pris.has(x)&&Math.abs(jr(x.date)-jr(o.date))<=max);if(c)pris.add(c);return !c});return R}
function nouvellesId(L){const deja=new Set(memoire.ops.map(o=>o.id)),vu={},N=[];for(const o of L){const k=idDe(o,''),n=vu[k]=(vu[k]||0)+1,id=idDe(o,n);if(!deja.has(id))N.push({id,date:o.date,lib:o.lib,montant:o.montant,compte:o.compte,nom:o.nom?String(o.nom).slice(0,42):nomDe(o.lib),...(o.cat?{cat:o.cat}:{}),...(o.indice?{indice:o.indice}:{}),...(o.src?{src:o.src}:{})})}return N}
const ajoute=(N,plus={})=>garde({...plus,ops:[...memoire.ops,...N].sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0)});

/* Calculs */
let OPS=[],FIN=null;
function calcule(){
  const L=memoire.ops.map(o=>({...o,cle:cleNom(o.nom)})),j=d=>Date.parse(d)/864e5,pris=new Set(),vir=o=>/\bVIR(EMENT)?\b/.test(norme(o.lib)),libre=o=>!memoire.choix[o.id];
  const M=new Map();for(const o of L)if(o.montant>0&&libre(o)&&!/DEPUIS (LIVRET|BOURSOBANK)|^VIR(EMENT)? ((INST|SEPA) (M|MR|MME|MLLE) |VIREMENT DE )/.test(norme(o.lib))){const k=o.compte+o.montant;(M.get(k)||M.set(k,[]).get(k)).push(o)}
  for(const o of L)if(o.montant<0&&libre(o)){const c=(M.get((o.compte==='commun'?'perso':'commun')+-o.montant)||[]).filter(x=>!pris.has(x.id)&&Math.abs(j(x.date)-j(o.date))<=4&&(vir(x)||vir(o))).sort((a,b)=>Math.abs(j(a.date)-j(o.date))-Math.abs(j(b.date)-j(o.date)))[0];if(c){pris.add(c.id);pris.add(o.id)}}
  /* Virement parti du compte personnel sans arriver sur le compte commun, alors que ses entrées sont connues : il est allé vers l'épargne */
  const cr=L.filter(o=>o.compte==='commun'&&o.montant>0),d1=cr[0]?.date,d2=L.findLast(o=>o.compte==='commun')?.date,versEp=o=>d1&&o.compte==='perso'&&o.montant<0&&o.date>=d1&&o.date<=d2&&/^VIR(EMENT)? (VIREMENT )?(INTERNE )?DEPUIS/.test(norme(o.lib));
  OPS=L.map(o=>{const c=memoire.choix[o.id]||(pris.has(o.id)&&'interne')||(!memoire.regles[o.cle]&&versEp(o)&&'epargne')||memoire.regles[o.cle]||o.cat||classe(o.lib,o.montant,o.indice,o.nom,o.compte),cat=CATS[c]?c:'aclasser',t=CATS[cat][1];return {...o,cat,type:t==='?'?(o.montant<0?'d':'r'):t}});
  FIN=OPS.length?OPS.at(-1).date:null;document.dispatchEvent(new Event('donnees'))}

/* Fichier préparé par Claude, ou sauvegarde */
const verifieObj=o=>{const r={},n=v=>Number.isFinite(v)&&v>=0;if(!o||typeof o!=='object')return r;for(const k of ['depenses','epargne'])if(n(o[k])&&o[k])r[k]=o[k];if(Array.isArray(o.projets))r.projets=o.projets.filter(p=>p&&p.id&&p.nom&&n(p.cible)&&p.cible&&n(p.deja)&&lireDate(p.date)===p.date).map(p=>({id:String(p.id),nom:String(p.nom).slice(0,40),cible:p.cible,deja:p.deja,date:p.date}));return r};
const TYPES=['PEA','Assurance-vie','Livret A','Livret','PER','Épargne salariale','Compte-titres','Autre'];
const verifiePl=L=>(Array.isArray(L)?L:[]).filter(p=>p&&p.id&&p.nom&&Array.isArray(p.releves)).map(p=>({id:String(p.id).slice(0,40),nom:String(p.nom).slice(0,40),type:TYPES.includes(p.type)?p.type:'Autre',etab:String(p.etab||'').slice(0,40),verse:Number.isFinite(p.verse)&&p.verse>0?p.verse:null,releves:p.releves.filter(r=>r&&lireDate(r.date)===r.date&&Number.isFinite(r.v)&&r.v>=0).map(r=>({date:r.date,v:r.v})).sort((a,b)=>a.date<b.date?-1:1)})).filter(p=>p.releves.length);
/* Même placement présent des deux côtés : on réunit les valeurs, le fichier importé l'emporte pour une même date */
const fusionPl=(A,B)=>{const m=new Map(A.map(p=>[p.id,p]));for(const p of B){const a=m.get(p.id),r=new Map([...(a?.releves||[]),...p.releves].map(x=>[x.date,x]));m.set(p.id,{...p,releves:[...r.values()].sort((x,y)=>x.date<y.date?-1:1)})}return [...m.values()]};
function verifie(f){
  if(!f||f.format!==FORMAT||f.version!==1||!Array.isArray(f.ops))throw new Error('Ce fichier ne vient pas de l’application Suivi dépenses.');
  const ops=f.ops.map(o=>{if(!o||lireDate(o.date)!==o.date||!Number.isFinite(o.montant)||!o.montant||!o.lib||!['commun','perso'].includes(o.compte)||o.cat&&!CATS[o.cat])throw new Error('Une opération de ce fichier est abîmée. Rien n’a été importé.');return {date:o.date,montant:Math.round(o.montant*100),lib:String(o.lib).replace(/\s+/g,' ').trim(),compte:o.compte,cat:o.cat,nom:o.nom,indice:o.indice,src:o.src==='api'?'api':undefined}});
  const dico=(o,ok)=>Object.fromEntries(Object.entries(o||{}).filter(([,v])=>ok(v)));
  return {ops,regles:dico(f.regles,v=>CATS[v]),choix:dico(f.choix,v=>CATS[v]),budgets:dico(f.budgets,v=>Number.isFinite(v)&&v>0),objectifs:verifieObj(f.objectifs),abos:dico(f.abos,v=>v&&['garde','revoir','resilie'].includes(v.etat)&&lireDate(v.le)===v.le),placements:verifiePl(f.placements),comptes:dico(f.comptes,v=>['commun','perso'].includes(v))}}
const exporte=()=>JSON.stringify({format:FORMAT,version:1,cree:new Date().toISOString(),ops:OPS.map(o=>({date:o.date,lib:o.lib,montant:o.montant/100,compte:o.compte,nom:o.nom,cat:o.cat==='aclasser'||o.cat==='interne'?undefined:o.cat,indice:o.indice,src:o.src})),regles:memoire.regles,choix:memoire.choix,budgets:memoire.budgets,objectifs:memoire.objectifs,abos:memoire.abos,placements:memoire.placements,comptes:memoire.comptes});
const fusionne=f=>({regles:{...memoire.regles,...f.regles},choix:{...memoire.choix,...f.choix},budgets:{...memoire.budgets,...f.budgets},objectifs:{...memoire.objectifs,...f.objectifs},abos:{...memoire.abos,...f.abos},placements:fusionPl(memoire.placements,f.placements),comptes:{...memoire.comptes,...f.comptes}});

/* Sauvegarde chiffrée : AES-256, clé tirée du mot de passe */
const enB=u=>{let s='';u=new Uint8Array(u);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)},deB=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const cleDe=async(mdp,sel,n)=>crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:sel,iterations:n},await crypto.subtle.importKey('raw',new TextEncoder().encode(mdp.normalize('NFKC')),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
async function chiffre(mdp){const sel=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),tours=600000;return JSON.stringify({format:CHIFFRE,version:1,cree:new Date().toISOString(),tours,sel:enB(sel),iv:enB(iv),donnees:enB(await crypto.subtle.encrypt({name:'AES-GCM',iv},await cleDe(mdp,sel,tours),new TextEncoder().encode(exporte())))})}
async function dechiffre(f,mdp){if(f.version!==1||!(f.tours>=1e5&&f.tours<=5e6))throw new Error('Cette sauvegarde est abîmée.');try{return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:deB(f.iv)},await cleDe(mdp,deB(f.sel),f.tours),deB(f.donnees))))}catch{throw new Error('Mot de passe incorrect, ou sauvegarde abîmée.')}}

/* Exemple fictif, jamais enregistré */
function exemple(){
  const L=[],fin=new Date();fin.setHours(12,0,0,0);let g=7;const h=()=>(g=(g*16807)%2147483647)/2147483647,e=(a,b)=>-Math.round((a+h()*(b-a))*100),iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const p=(d,compte,lib,montant)=>{if(d<=fin)L.push({date:iso(d),compte,lib,montant})};
  for(let m=-7;m<=0;m++){const j=n=>new Date(fin.getFullYear(),fin.getMonth()+m,n,12);
    p(j(1),'perso','VIR SEPA SALAIRE EMPLOYEUR EXEMPLE',240000);p(j(2),'perso','VIR SEPA COMPTE COMMUN',-120000);p(j(2),'commun','VIR SEPA RECU COMPTE COMMUN',120000);p(j(3),'commun','VIR SEPA RECU CONJOINT EXEMPLE',120000);
    p(j(5),'commun','PRLV SEPA ECHEANCE PRET IMMOBILIER',-98000);p(j(8),'commun','PRLV SEPA FOURNISSEUR ELECTRICITE GAZ',-11200);p(j(10),'commun','PRLV SEPA ASSURANCE HABITATION',-2850);p(j(12),'commun','PRLV SEPA ABONNEMENT INTERNET',-2999);p(j(6),'perso','PRLV SEPA ABONNEMENT MOBILE',-1299);p(j(14),'perso','PRLV SEPA ABONNEMENT VIDEO',-1099);p(j(4),'perso','VIR SEPA LIVRET EPARGNE',-25000);
    for(let d=2;d<=28;d+=4)p(j(d),'commun','CARTE SUPERMARCHE EXEMPLE',e(38,115));for(let d=4;d<=28;d+=8)p(j(d),'perso','CARTE STATION CARBURANT',e(42,68));for(let d=3;d<=27;d+=6)p(j(d),'perso','CARTE RESTAURANT LE MIDI',e(11,19));
    p(j(7),'commun','CARTE BOULANGERIE DU COIN',e(6,14));p(j(16),'commun','CARTE PIZZERIA DU PORT',e(32,58));p(j(18),'perso','CARTE BOUTIQUE ZEPHYR',e(20,90));p(j(21),'commun','CARTE PHARMACIE CENTRALE',e(8,35));p(j(23),'commun','CARTE CINEMA DU PARC',e(18,30));if(m%2)p(j(19),'commun','CARTE BRICOLAGE MAISON',e(40,190))}
  Object.assign(memoire,{ops:[],regles:{},choix:{},budgets:{courses:55000,resto:16000,transport:18000,loisirs:8000},objectifs:{depenses:230000,epargne:25000,projets:[{id:'x',nom:'Vacances d’été',cible:180000,deja:60000,date:`${fin.getFullYear()+1}-07-01`}]},abos:{},placements:[['x1','PEA','PEA','Courtier exemple',400000,410000,14],['x2','Assurance-vie','Assurance-vie','Assureur exemple',600000,612000,9],['x3','Livret A','Livret A','Banque exemple',null,280000,-60]].map(([id,nom,type,etab,verse,v,g])=>({id,nom,type,etab,verse,releves:[-5,-4,-3,-2,-1,0].map(m=>({date:iso(new Date(fin.getFullYear(),fin.getMonth()+m,m?28:fin.getDate(),12)),v:v+m*g*1000+(m%2?g*500:0)}))})),comptes:{},demo:true});memoire.ops=nouvelles(L).sort((a,b)=>a.date<b.date?-1:1);calcule()}
