/* Import, sauvegarde, apparence, installation et mises à jour */
const dit=(t,ko)=>$$('.message').forEach(e=>{e.textContent=t||'';e.className='message '+(ko?'ko':'ok');e.hidden=!t});
const regle=async(k,v)=>garde({reglages:{...memoire.reglages,[k]:v}},false).catch(e=>console.error(e));
const jourL=t=>t?new Date(t).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'}):'jamais';
function theme(){const t=memoire.reglages.theme||'clair',s=t==='sombre'||t==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.dataset.theme=s?'sombre':'clair';$('meta[name=theme-color]').content=s?'#0E3352':'#12456B';$$('[data-theme-choix]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.themeChoix===t))}
function etatGeneral(){const plein=memoire.ops.length>0,r=memoire.reglages;$('#accueil').hidden=plein;$('#app').hidden=!plein;$('#demo').hidden=!memoire.demo;
  const vieux=!memoire.demo&&r.modifie&&(!r.sauve||r.modifie>r.sauve)&&Date.now()-(r.sauve||r.premier||r.modifie)>7*864e5;$('#rappel').hidden=!vieux;$('#rappel p').textContent=r.sauve?'Ta dernière sauvegarde a plus d’une semaine.':'Tes données ne sont que sur cet appareil. Protège-les par une sauvegarde.';$('#s-etat').textContent='Dernière sauvegarde : '+jourL(r.sauve)+'.';$('#r-salaire').checked=r.salaireDecale!==false;
  const G=Object.entries(memoire.regles).sort();$('#g-dit').textContent=G.length?'Touche une ligne pour l’oublier.':'Quand tu changes la catégorie d’un commerçant, l’application s’en souvient ici.';$('#g-liste').innerHTML=G.map(([k,c])=>`<button type="button" class="lg" data-oublie="${esc(k)}"><span class="nom">${esc(k)}</span><b>${nomCat(c)}</b></button>`).join('');theme()}
document.addEventListener('donnees',etatGeneral);
$('#g-liste').addEventListener('click',e=>{const b=e.target.closest('[data-oublie]');if(!b)return;const r={...memoire.regles};delete r[b.dataset.oublie];garde({regles:r}).catch(()=>dit('L’enregistrement a échoué.',true))});

/* Import : chaque fichier bancaire passe par une fiche de contrôle avant d'être ajouté */
let file=[],attente=null,fini=0,passe=0;
const quitteDemo=()=>{if(memoire.demo)Object.assign(memoire,{ops:[],regles:{},choix:{},budgets:{},objectifs:{},abos:{},placements:[],comptes:{},demo:false})};
async function lance(F0){dit('Lecture…');fini=passe=0;const E=[],F=[];for(const f of F0)try{const t=new Uint8Array(await f.slice(0,4).arrayBuffer());if(t[0]===80&&t[1]===75&&!/\.xls/i.test(f.name))F.push(...await dezippe(f));else F.push(f)}catch(e){E.push(`${f.name} : ${e.message}`)}
  for(const f of F)try{
    if(f.size>3e7)throw new Error('ce fichier est trop lourd.');const t=await texteDe(f);if(/^PK|^\u00d0\u00cf/.test(t))throw new Error('c’est un fichier Excel. Choisis le format CSV à la banque, ou envoie-le à Claude.');
    let o=null;try{o=JSON.parse(t)}catch{}
    if(o?.format===CHIFFRE){attente=o;$$('.mdp-ouvre').forEach(e=>{e.hidden=false});continue}
    if(o){const v=verifie(o),avant=memoire.demo;quitteDemo();const N=nouvelles(v.ops);fini+=N.length;passe+=v.ops.length-N.length;await ajoute(N,fusionne(v));if(avant)etat.ref=null;continue}
    const r=lireBanque(t),G={};for(const x of r.ops)(G[x.num]??=[]).push(x);for(const n in G)file.push({nom:f.name,num:n,ops:G[n],rate:r.rate})
  }catch(e){E.push(`${f.name} : ${e.message||'lecture impossible.'}`)}
  if(E.length)dit(E.join(' '),true);else dit('');E.length?file.length&&suivant(true):suivant()}
function suivant(erreur){const x=file[0];if(!x){fermeF();if(!erreur&&(fini||passe)){etat.ref=null;const a=!memoire.reglages.premier;if(a&&!memoire.demo)regle('premier',Date.now());navigator.storage?.persist?.();etatGeneral();ouvre('resume');if(attente)ouvre('importer');dit(`${pluriel(fini,'opération')} ajoutée${fini>1?'s':''}${passe?`, ${passe} déjà présente${passe>1?'s':''}`:''}.`)}return}
  const D=x.ops.map(o=>o.date).sort(),s=x.ops.filter(o=>o.montant<0),conn=memoire.comptes[x.num]||(/commun|joint/i.test(x.nom)?'commun':/perso/i.test(x.nom)?'perso':'');
  feuille(`<h2 id="f-titre">Quel compte ?</h2><p class="muet">${esc(x.nom)}${x.num?` · compte finissant par ${esc(x.num)}`:''}</p><p><b>${pluriel(x.ops.length,'opération')}</b>, du ${dt(D[0],{day:'numeric',month:'long',year:'numeric'})} au ${dt(D.at(-1),{day:'numeric',month:'long',year:'numeric'})}.<br>Sorties : ${eur2(-s.reduce((a,o)=>a+o.montant,0))}. Entrées : ${eur2(x.ops.reduce((a,o)=>a+Math.max(0,o.montant),0))}.</p>${x.rate?`<p class="ko" style="color:var(--color-bad)">${pluriel(x.rate,'ligne')} non lue${x.rate>1?'s':''}. Compare ces totaux à ceux de ta banque.</p>`:''}<div class="puces">${['commun','perso'].map(c=>`<button type="button" data-cpt="${c}" aria-pressed="${c===conn}">Compte ${NOMC[c].toLowerCase()}</button>`).join('')}</div><button type="button" class="bt" id="f-ok" ${conn?'':'disabled'}>Ajouter ces opérations</button><button type="button" class="bt b2" id="f-non">Ne pas l’importer</button><p id="f-err" class="danger" hidden></p>`);
  let c=conn;$$('#f-corps [data-cpt]').forEach(b=>b.addEventListener('click',()=>{c=b.dataset.cpt;$$('#f-corps [data-cpt]').forEach(z=>z.setAttribute('aria-pressed',z===b));$('#f-ok').disabled=false}));
  $('#f-ok').addEventListener('click',async e=>{e.target.disabled=true;try{quitteDemo();const N=nouvelles(x.ops.map(o=>({...o,compte:c})));await ajoute(N,x.num?{comptes:{...memoire.comptes,[x.num]:c}}:{});fini+=N.length;passe+=x.ops.length-N.length;file.shift();suivant()}catch{e.target.disabled=false;$('#f-err').hidden=false;$('#f-err').textContent='L’enregistrement a échoué. Rien n’a été ajouté.'}});
  $('#f-non').addEventListener('click',()=>{file.shift();suivant()})}
$('#feuille').addEventListener('close',()=>{if(file.length&&!$('#feuille').open)file=[]});
$$('input[data-import]').forEach(i=>i.addEventListener('change',async()=>{const F=[...i.files];i.value='';if(F.length)await lance(F).catch(()=>dit('L’import a échoué.',true))}));
$$('.mdp-ouvre').forEach(f=>f.addEventListener('submit',async e=>{e.preventDefault();if(!attente)return;const k=f.querySelector('input');dit('Ouverture de la sauvegarde…');try{const v=verifie(await dechiffre(attente,k.value));quitteDemo();const N=nouvelles(v.ops);await ajoute(N,fusionne(v));fini=N.length;passe=v.ops.length-N.length;attente=null;k.value='';$$('.mdp-ouvre').forEach(x=>{x.hidden=true});suivant()}catch(x){dit(x.message||'La restauration a échoué.',true)}}));

/* Sauvegarde */
function telecharge(f){const u=URL.createObjectURL(f),a=document.createElement('a');a.href=u;a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(u),6e4)}
const refuseDemo=()=>window.APERCU&&!memoire.demo&&event?.target?.id!=='effacer'?(dit('Les fichiers ne peuvent pas sortir de cet aperçu. La sauvegarde fonctionne dans l’application en ligne.',true),scrollTo(0,0),true):memoire.demo&&(dit('Tu regardes l’exemple : il n’y a rien à enregistrer. Importe d’abord tes comptes.',true),scrollTo(0,0),true);
const jourF=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
$('#s-form').addEventListener('submit',async e=>{e.preventDefault();if(refuseDemo())return;const a=$('#s-1').value;scrollTo(0,0);if(a.length<8)return dit('Choisis au moins 8 caractères.',true);if(a!==$('#s-2').value)return dit('Les deux mots de passe sont différents.',true);dit('Chiffrement…');
  try{const f=new File([await chiffre(a)],`sauvegarde-depenses-${jourF()}.txt`,{type:'text/plain'});let envoi=false;if(navigator.canShare?.({files:[f]}))try{await navigator.share({files:[f]});envoi=true}catch(x){if(x.name==='AbortError')return dit('')}if(!envoi)telecharge(f);$('#s-1').value=$('#s-2').value='';await regle('sauve',Date.now());dit(envoi?'Sauvegarde envoyée. Vérifie qu’elle est bien arrivée.':'Sauvegarde chiffrée dans tes téléchargements. Range-la dans Drive.')}catch{dit('La sauvegarde a échoué. Réessaie.',true)}});
$('#pour-claude').addEventListener('click',()=>{if(!refuseDemo())telecharge(new File([exporte()],`depenses-pour-claude-${jourF()}.json`,{type:'application/json'}))});
$('[data-va=sauver]').addEventListener('click',()=>{ouvre('reglages');$('#sauver').scrollIntoView()});
$('#r-salaire').addEventListener('change',e=>regle('salaireDecale',e.target.checked));
$$('[data-theme-choix]').forEach(b=>b.addEventListener('click',()=>regle('theme',b.dataset.themeChoix)));matchMedia('(prefers-color-scheme: dark)').addEventListener('change',theme);
$('#effacer').addEventListener('click',()=>{if(refuseDemo())return;$('#confirme').hidden=false;$('#effacer').hidden=true;$('#non').focus()});$('#non').addEventListener('click',()=>{$('#confirme').hidden=true;$('#effacer').hidden=false});
$('#oui').addEventListener('click',async()=>{try{await base.vider();location.reload()}catch{dit('L’effacement a échoué.',true)}});
$('#essai').addEventListener('click',()=>{exemple();etat.ref=null;ouvre('resume')});$('#demo-fin').addEventListener('click',()=>{quitteDemo();calcule();dit('');scrollTo(0,0)});

/* Installation, hors ligne et nouvelles versions */
let invite=null;const etatInst=()=>$$('.installer').forEach(e=>{e.hidden=matchMedia('(display-mode: standalone)').matches;e.querySelector('button').hidden=!invite;e.querySelector('.manuel').hidden=!!invite});
addEventListener('beforeinstallprompt',e=>{e.preventDefault();invite=e;etatInst()});addEventListener('appinstalled',()=>{invite=null;etatInst()});$$('.installer button').forEach(b=>b.addEventListener('click',async()=>{if(!invite)return;invite.prompt();await invite.userChoice;invite=null;etatInst()}));etatInst();
if(!window.APERCU&&'serviceWorker' in navigator&&location.protocol.startsWith('http')){let re=false;const eu=!!navigator.serviceWorker.controller;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!eu||re)return;if($('#feuille').open||$('#s-1').value){$('#nouvelle').hidden=false;return}re=true;location.reload()});navigator.serviceWorker.register('sw.js').then(r=>document.addEventListener('visibilitychange',()=>{if(!document.hidden)r.update().catch(()=>{})})).catch(e=>console.error(e))}
$('#nouvelle button').addEventListener('click',()=>location.reload());
base.lire().then(o=>{Object.assign(memoire,o);calcule();if(!memoire.ops.length&&window.APERCU)exemple();if(memoire.ops.length)ouvre(location.hash.slice(1)||'resume');document.dispatchEvent(new Event('pret'))}).catch(()=>{$('#accueil').hidden=false;dit('Le stockage de ce navigateur est bloqué. Ouvre l’application dans Chrome, hors navigation privée.',true)});
