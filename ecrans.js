/* Écrans : périodes, listes et graphiques */
const $=s=>document.querySelector(s),$$=s=>document.querySelectorAll(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const F0=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:0}),F2=new Intl.NumberFormat('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2}),eur=c=>F0.format(Math.round(c/100)||0)+'\u00a0€',eur2=c=>F2.format(c/100)+'\u00a0€',pluriel=(n,m)=>`${n} ${m}${n>1?'s':''}`;
const jr=s=>new Date(s+'T12:00:00Z'),iso=d=>d.toISOString().slice(0,10),plus=(s,n)=>{const d=jr(s);d.setUTCDate(d.getUTCDate()+n);return iso(d)},ecart=(a,b)=>Math.round((jr(b)-jr(a))/864e5),dt=(s,o)=>jr(s).toLocaleDateString('fr-FR',{timeZone:'UTC',...o}),court=s=>dt(s,{day:'numeric',month:'short'}),maj=s=>s[0].toUpperCase()+s.slice(1);
const etat={tab:'resume',compte:'tout',vue:'mois',ref:null,cat:'',q:'',n:80,seul:false,mcat:''};
const NOMC={commun:'Commun',perso:'Personnel'};
function periode(ref,vue=etat.vue){let du,au,nom;if(vue==='semaine'){du=plus(ref,-((jr(ref).getUTCDay()+6)%7));au=plus(du,6);nom=`${court(du)} – ${court(au)}`}else if(vue==='mois'){du=ref.slice(0,8)+'01';au=plus(plus(du,31).slice(0,8)+'01',-1);nom=maj(dt(du,{month:'long',year:'numeric'}))}else{du=ref.slice(0,4)+'-01-01';au=ref.slice(0,4)+'-12-31';nom=ref.slice(0,4)}return {du,au,nom}}
const avant=(p,vue=etat.vue)=>periode(plus(p.du,-1),vue);
const du=c=>OPS.filter(o=>etat.compte==='tout'||o.compte===etat.compte),entre=(L,a,b)=>L.filter(o=>o.date>=a&&o.date<=b),somme=(L,t)=>L.reduce((s,o)=>o.type===t?s+o.montant:s,0),dep=L=>-somme(L,'d');
const parCat=L=>{const m={};for(const o of L)if(o.type==='d')m[o.cat]=(m[o.cat]||0)-o.montant;return Object.entries(m).sort((a,b)=>b[1]-a[1])};
const nomCat=c=>CATS[c][0];

/* Graphiques SVG dessinés à la largeur de l'écran */
function echelle(max){const p=10**Math.floor(Math.log10(max/3||1)),k=[1,2,2.5,5,10].find(k=>k*p*3>=max)*p;const T=[];for(let v=0;v<max+k*.999;v+=k)T.push(v);return T}
const axe=v=>v>=1e5?F0.format(v/100):String(Math.round(v/100));
function bulle(el,n,pos,texte){const t=document.createElement('div');t.className='tip';t.hidden=true;el.append(t);const s=el.querySelector('svg'),g=s.querySelector('.vise');const vu=e=>{const x=e.clientX-s.getBoundingClientRect().left;let i=0,b=1e9;for(let k=0;k<n;k++){const d=Math.abs(pos(k)-x);if(d<b){b=d;i=k}}t.textContent=texte(i);t.hidden=false;const w=t.offsetWidth;t.style.left=Math.max(0,Math.min(s.clientWidth-w,pos(i)-w/2))+'px';t.style.top='-6px';g.setAttribute('x1',pos(i));g.setAttribute('x2',pos(i));g.style.display=''};s.addEventListener('pointermove',vu);s.addEventListener('pointerdown',vu);s.addEventListener('pointerleave',()=>{t.hidden=true;g.style.display='none'})}
const cadre=(W,H,T,y,g)=>T.map(v=>`<line x1="${g}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--cds-chart-grid)"/><text x="${g-8}" y="${y(v)+4}" text-anchor="end">${axe(v)}</text>`).join('');
const VISE=(h,b)=>`<line class="vise" y1="${h}" y2="${b}" stroke="var(--cds-chart-reference)" stroke-dasharray="3 3" style="display:none"/>`;

function resume(){
  const L=du(),p=periode(etat.ref),q=avant(p),A=entre(L,p.du,p.au),encours=FIN<p.au&&FIN>=p.du,n=ecart(p.du,encours?FIN:p.au),finQ=encours?[plus(q.du,n),q.au].sort()[0]:q.au,B=entre(L,q.du,finQ),d=dep(A),e=dep(B),connu=L.length&&L[0].date<=plus(q.du,3);
  $('#p-nom').textContent=p.nom;$('#total').textContent=eur(d);
  $('[data-pas="1"]').disabled=p.au>=FIN;$('[data-pas="-1"]').disabled=p.du<=OPS[0].date;
  const mot={semaine:'la semaine précédente',mois:'le mois précédent',annee:'l’année précédente'}[etat.vue],x=d-e;
  $('#duel').innerHTML=!connu||!e?`<strong>Pas encore de période à comparer</strong><p class="mu">Importe un export plus ancien pour voir ton évolution.</p>`:`<strong>${Math.abs(x)<Math.max(500,e*.02)?'Autant que '+mot:`${eur(Math.abs(x))} de ${x>0?'plus':'moins'} que ${mot}`}</strong><p class="mu">${encours?`À la même date, tu en étais à ${eur(e)}.`:`Tu avais dépensé ${eur(e)}.`}</p>`;
  const r=somme(A,'r'),ep=-somme(A,'e'),it=somme(A,'n'),T=[['Revenus',r],['Mis de côté',ep]];if(etat.compte!=='tout'&&it)T.push([it>0?'Reçu de ton autre compte':'Versé à ton autre compte',Math.abs(it)]);T.push(['Reste',r+it-d-ep]);
  $('#tuiles').innerHTML=T.map(([a,b])=>`<div><span>${a}</span><strong>${eur(b)}</strong></div>`).join('');
  const C=parCat(A),mx=Math.max(1,...C.map(c=>c[1])),P=Object.fromEntries(parCat(B));
  $('#cats').innerHTML=C.length?C.map(([c,v])=>`<button type="button" class="lg" data-cat="${c}"><span class="nom">${nomCat(c)}</span><b>${eur(v)}</b><small>${d>0&&v>0?Math.round(100*v/d)+' % du total':''}</small><small>${P[c]&&connu?Math.abs(v-P[c])<100?'stable':`${v>=P[c]?'+':'−'}${eur(Math.abs(v-P[c]))}`:''}</small><div class="brr"><i style="width:${Math.max(0,100*v/mx)}%"></i></div></button>`).join(''):'<p class="vide-p">Aucune dépense sur cette période.</p>';
  $('#grosses').innerHTML=A.filter(o=>o.type==='d'&&o.montant<0).sort((a,b)=>a.montant-b.montant).slice(0,5).map(ligne).join('')||'<p class="vide-p">Rien à afficher.</p>';
  const K=A.filter(o=>o.cat==='aclasser').length;$('#a-classer').hidden=!K;$('#a-classer p').textContent=`${pluriel(K,'opération')} à classer.`;
  const D=['commun','perso'].map(c=>[c,OPS.findLast(o=>o.compte===c)?.date]).filter(x=>x[1]).sort((a,b)=>a[1]<b[1]?-1:1),ret=D.length>1&&ecart(D[0][1],D[1][1])>6;$('#retard').hidden=!ret;if(ret)$('#retard p').textContent=`Le compte ${NOMC[D[0][0]].toLowerCase()} s’arrête au ${court(D[0][1])}, l’autre au ${court(D[1][1])}. Les totaux sont incomplets.`;
  cumul(L,p,q,encours?FIN:p.au)}
function cumul(L,p,q,fin){
  const el=$('#cumul'),serie=(a,b)=>{const m={};for(const o of entre(L,a,b))if(o.type==='d')m[o.date]=(m[o.date]||0)-o.montant;const S=[];let s=0;for(let d=a;d<=b;d=plus(d,1))S.push(s+=m[d]||0);return S},S=serie(p.du,fin),Q=serie(q.du,q.au),a2=Q.some(Boolean),n=Math.max(ecart(p.du,p.au)+1,Q.length),W=el.clientWidth,H=220,g=50,b=H-26,T=echelle(Math.max(100,...S,...(a2?Q:[]))),y=v=>b-(b-12)*v/T.at(-1),x=i=>g+4+(W-g-10)*i/(n-1),L2=s=>s.map((v,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(v).toFixed(1)).join('');
  const lab=etat.vue==='semaine'?[0,1,2,3,4,5,6].map(i=>[i,dt(plus(p.du,i),{weekday:'short'})]):etat.vue==='mois'?[0,7,14,21,28].filter(i=>i<n).map(i=>[i,i+1]):[0,3,6,9].map(m=>[ecart(p.du,p.du.slice(0,5)+String(m+1).padStart(2,'0')+'-01'),['janv.','avr.','juil.','oct.'][m/3]]);
  $('#cumul-dit').textContent='Total qui s’accumule depuis le début de la période.';$('#cumul-cle').innerHTML=`<span><i class="trait" style="background:var(--accent)"></i>${esc(p.nom)}</span>${a2?`<span><i class="trait" style="background:var(--cds-chart-reference)"></i>${esc(q.nom)}</span>`:''}`;
  el.innerHTML=`<svg height="${H}" width="${W}" role="img" aria-label="Dépenses cumulées">${cadre(W,H,T,y,g)}${lab.map(([i,t])=>`<text x="${x(i)}" y="${H-4}" text-anchor="middle">${t}</text>`).join('')}${VISE(8,b)}${a2?`<path d="${L2(Q)}" fill="none" stroke="var(--cds-chart-reference)" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round"/>`:''}<path d="${L2(S)}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(S.length-1)}" cy="${y(S.at(-1))}" r="5" fill="var(--accent)" stroke="var(--color-bg)" stroke-width="2"/></svg>`;
  bulle(el,n,x,i=>`${i<ecart(p.du,p.au)+1?maj(dt(plus(p.du,i),{weekday:'short',day:'numeric',month:'short'})):'Jour '+(i+1)}${S[i]!=null?'\nCette période : '+eur(S[i]):''}${a2&&Q[i]!=null?'\nAvant : '+eur(Q[i]):''}`)}
const ligne=o=>`<button type="button" class="lg" data-op="${esc(o.id)}"><span class="nom">${esc(o.nom)}</span><b class="${o.montant>0?'ok':''}">${o.montant>0?'+':''}${eur2(o.montant)}</b><small><i class="pt ${o.compte}"></i>${NOMC[o.compte]} · ${nomCat(o.cat)}</small><small>${court(o.date)}</small></button>`;

function operations(){
  const s=$('#o-cat');s.innerHTML='<option value="">Toutes les catégories</option>'+Object.keys(CATS).map(c=>`<option value="${c}">${nomCat(c)}</option>`).join('');s.value=etat.cat;
  const q=norme(etat.q),qm=etat.q.replace(/\s|€/g,'').replace('.',','),p=periode(etat.ref);let L=(q?du():entre(du(),p.du,p.au)).filter(o=>(!etat.cat||o.cat===etat.cat)&&(!q||norme(o.nom+' '+o.lib+' '+nomCat(o.cat)).includes(q)||/\d/.test(qm)&&F2.format(Math.abs(o.montant)/100).replace(/\s/g,'').startsWith(qm))).reverse();
  $('#p-nom').textContent=p.nom;const d=dep(L),r=somme(L,'r');$('#o-dit').textContent=L.length?`${pluriel(L.length,'opération')}${q?' sur toutes les périodes':''}${d>0?` · ${eur2(d)} de dépenses`:''}${r>0?` · ${eur2(r)} de revenus`:''}`:'Aucune opération ne correspond.';
  let h='',j='';for(const o of L.slice(0,etat.n)){if(o.date!==j){if(j)h+='</div>';j=o.date;h+=`<h3 class="jour">${maj(dt(j,{weekday:'long',day:'numeric',month:'long',...(q?{year:'numeric'}:{})}))}</h3><div class="lignes">`}h+=ligne(o)}$('#o-liste').innerHTML=h+(j?'</div>':'');$('#o-plus').hidden=L.length<=etat.n}

const moisDe=(L,n)=>{let m=FIN.slice(0,7)+'-01';const R=[];for(let i=0;i<n;i++){R.unshift(m.slice(0,7));m=plus(m,-1).slice(0,8)+'01'}return R.filter(x=>x>=OPS[0].date.slice(0,7))};
function tendances(){
  const L=du(),M=moisDe(L,12),s=$('#m-cat');s.innerHTML='<option value="">Toutes les dépenses</option>'+Object.keys(CATS).filter(c=>CATS[c][1]==='d').map(c=>`<option value="${c}">${nomCat(c)}</option>`).join('');s.value=etat.mcat;
  const C=etat.compte==='tout'?['commun','perso']:[etat.compte],V=M.map(m=>C.map(c=>Math.max(0,dep(L.filter(o=>o.compte===c&&o.date.startsWith(m)&&(!etat.mcat||o.cat===etat.mcat)))))),tot=V.map(v=>v.reduce((a,b)=>a+b,0));
  const pleins=tot.slice(0,-1).slice(-6);$('#m-dit').textContent=pleins.length>1?`${eur(pleins.reduce((a,b)=>a+b,0)/pleins.length)} par mois en moyenne sur les ${pleins.length} mois précédents.`:'La moyenne apparaîtra après deux mois de données.';
  $('#m-cle').innerHTML=C.length>1?C.map(c=>`<span><i style="background:var(--c-${c})"></i>${NOMC[c]}</span>`).join(''):'';
  const el=$('#m-graphe'),W=el.clientWidth,H=240,g=50,b=H-26,T=echelle(Math.max(100,...tot)),y=v=>b-(b-22)*v/T.at(-1),pas=(W-g)/M.length,l=Math.min(34,pas*.66),x=i=>g+pas*(i+.5);
  el.innerHTML=`<svg height="${H}" width="${W}" role="img" aria-label="Dépenses par mois">${cadre(W,H,T,y,g)}${VISE(8,b)}${V.map((v,i)=>{let k=0;const sup=v.findLastIndex(z=>z>0);return v.map((z,n)=>{if(!z)return'';const y0=y(k),y1=y(k+=z),h=Math.max(1,y0-y1-(n<sup?2:0)),yy=y0-h-(n<sup?0:0),r=n===sup?Math.min(4,h):0;return `<path fill="var(--c-${C[n]})" d="M${x(i)-l/2} ${yy+h}v${-(h-r)}q0 ${-r} ${r} ${-r}h${l-2*r}q${r} 0 ${r} ${r}v${h-r}z"/>`}).join('')+(M.length<8||i%2===(M.length-1)%2?`<text x="${x(i)}" y="${H-4}" text-anchor="middle">${dt(M[i]+'-01',{month:'short'})}</text>`:'')}).join('')}<text x="${x(M.length-1)}" y="${y(tot.at(-1))-7}" text-anchor="middle" style="fill:var(--color-fg);font-weight:650">${axe(tot.at(-1))}</text></svg>`;
  bulle(el,M.length,x,i=>`${maj(dt(M[i]+'-01',{month:'long',year:'numeric'}))}\n${C.length>1?C.map((c,n)=>`${NOMC[c]} : ${eur(V[i][n])}`).join('\n')+'\n':''}Total : ${eur(tot[i])}`);
  $('#m-table').innerHTML=[...M].reverse().map(m=>{const A=L.filter(o=>o.date.startsWith(m));return `<tr><td>${maj(dt(m+'-01',{month:'short',year:'2-digit'}))}</td><td>${eur(somme(A,'r'))}</td><td class="v">${eur(dep(A))}</td><td>${eur(-somme(A,'e'))}</td></tr>`}).join('');
  const R=recurrents(L),t=R.reduce((a,r)=>a+r.m,0);$('#r-dit').textContent=R.length?`Environ ${eur(t)} par mois, soit ${eur(12*t)} par an. Repéré aux montants proches, au moins trois mois de suite.`:'Il faut au moins trois mois d’opérations pour repérer tes prélèvements réguliers.';
  $('#recurrents').innerHTML=R.map(r=>`<button type="button" class="lg" data-q="${esc(r.o.nom)}"><span class="nom">${esc(r.o.nom)}</span><b>${eur2(r.m)}</b><small><i class="pt ${r.o.compte}"></i>${NOMC[r.o.compte]} · ${nomCat(r.o.cat)}</small><small>vers le ${r.j}</small></button>`).join('')}
function recurrents(L){const G={};for(const o of L)if(o.montant<0&&o.type==='d'&&!['courses','resto','retraits'].includes(o.cat))(G[o.compte+o.cle]??=[]).push(o);const R=[];
  for(const g of Object.values(G)){const D=g.slice(-4),M=new Set(D.map(o=>o.date.slice(0,7)));if(D.length<3||M.size<D.length||ecart(D.at(-1).date,FIN)>40)continue;const V=D.map(o=>-o.montant).sort((a,b)=>a-b),m=V[V.length>>1];if(V.some(v=>Math.abs(v-m)>.15*m))continue;let ok=true;for(let i=1;i<D.length;i++){const e=ecart(D[i-1].date,D[i].date);if(e<24||e>38)ok=false}if(ok)R.push({o:D.at(-1),m:-D.at(-1).montant,j:+D.at(-1).date.slice(8)})}return R.sort((a,b)=>b.m-a.m)}

function budgets(){
  const p=periode(FIN,'mois'),A=entre(OPS,p.du,p.au),V=Object.fromEntries(parCat(A)),av=(ecart(p.du,FIN)+1)/(ecart(p.du,p.au)+1),K=Object.keys(CATS).filter(c=>CATS[c][1]==='d').sort((a,b)=>(!!memoire.budgets[b]-!!memoire.budgets[a])||(V[b]||0)-(V[a]||0));
  $('#b-titre').textContent=maj(dt(p.du,{month:'long',year:'numeric'}))+', tous comptes';
  $('#b-liste').innerHTML=K.map(c=>{const b=memoire.budgets[c],v=Math.max(0,V[c]||0),r=b-v;return `<div class="bud"><label for="b-${c}">${nomCat(c)}</label><input inputmode="numeric" id="b-${c}" data-bud="${c}" value="${b?Math.round(b/100):''}" placeholder="€ / mois" autocomplete="off"><div class="etat">${b?`<div class="brr"><i class="${r<0?'trop':''}" style="width:${Math.min(100,100*v/b)}%"></i><u style="left:${100*av}%"></u></div>`:''}<small class="${b&&r<0?'ko':''}">${b?(r<0?`Dépassé de ${eur(-r)} (${eur(v)} dépensés)`:`${eur(v)} dépensés, reste ${eur(r)}`):`${eur(v)} ce mois-ci`}</small></div></div>`}).join('')}

function importer(){$('#etat').innerHTML=['commun','perso'].map(c=>{const L=OPS.filter(o=>o.compte===c);return `<div class="lg"><span class="nom"><i class="pt ${c}"></i>Compte ${NOMC[c].toLowerCase()}</span><b>${L.length?'jusqu’au '+court(L.at(-1).date):'rien encore'}</b><small>${L.length?pluriel(L.length,'opération')+' depuis le '+dt(L[0].date,{day:'numeric',month:'long',year:'numeric'}):'Importe un premier export'}</small></div>`}).join('')}

/* Fiche d'une opération : changer sa catégorie */
const feuille=h=>{$('#f-corps').innerHTML=h;if(!$('#feuille').open)$('#feuille').showModal()},fermeF=()=>$('#feuille').close();
function ouvreOp(id){const o=OPS.find(x=>x.id===id);if(!o)return;const n=OPS.filter(x=>x.cle===o.cle).length,pos=Object.keys(CATS).filter(c=>c!=='aclasser'&&(o.montant>0||CATS[c][1]!=='r'));
  feuille(`<h2 id="f-titre">${esc(o.nom)}</h2><p><b>${o.montant>0?'+':''}${eur2(o.montant)}</b> · ${dt(o.date,{weekday:'long',day:'numeric',month:'long',year:'numeric'})} · ${NOMC[o.compte]}</p><p class="muet">${esc(o.lib)}</p><label class="co"><input type="checkbox" id="f-tous" ${o.cle?'checked':'disabled'}><span>Ranger aussi toutes les opérations «\u00a0${esc(o.nom)}\u00a0»${n>1?` (${n})`:''} et les prochaines</span></label><div class="puces">${pos.map(c=>`<button type="button" data-choisir="${c}" aria-pressed="${c===o.cat}">${nomCat(c)}</button>`).join('')}</div><button type="button" class="bt b2" data-fermer>Fermer</button>`);
  $('#f-corps').querySelectorAll('[data-choisir]').forEach(b=>b.addEventListener('click',async()=>{const c=b.dataset.choisir,choix={...memoire.choix};try{if($('#f-tous').checked){for(const x of memoire.ops)if(cleNom(x.nom)===o.cle)delete choix[x.id];const interne=OPS.find(x=>x.id===o.id).cat==='interne';if(interne)choix[o.id]=c;await garde({choix,regles:{...memoire.regles,[o.cle]:c}})}else{choix[o.id]=c;await garde({choix})}fermeF()}catch{b.textContent='Échec, réessaie'}}))}

const TITRES={resume:'Mes dépenses',operations:'Opérations',tendances:'Tendances',budgets:'Budgets',importer:'Importer',reglages:'Réglages'};
function dessine(){if(!OPS.length||$('#app').hidden)return;etat.ref=etat.ref||FIN;const t=etat.tab;$('#titre').textContent=TITRES[t];$('#maj-date').textContent='Opérations jusqu’au '+dt(FIN,{day:'numeric',month:'long',year:'numeric'});
  $('#filtres').hidden=!['resume','operations','tendances'].includes(t);$('#f-periode').hidden=t==='tendances'||t==='operations'&&!!etat.q;$('#cime').hidden=t!=='resume';
  for(const [a,v] of [['compte',etat.compte],['vue',etat.vue]])$$(`[data-${a}]`).forEach(b=>b.setAttribute('aria-pressed',b.dataset[a]===v));
  const p=periode(etat.ref);$('[data-pas="1"]').disabled=p.au>=FIN;$('[data-pas="-1"]').disabled=p.du<=OPS[0].date;
  ({resume,operations,tendances,budgets,importer})[t]?.()}
function ouvre(t,garder){if(!TITRES[t])t='resume';etat.tab=t;if(!garder){etat.cat='';etat.q='';$('#q').value=''}etat.n=80;$$('.tab').forEach(s=>{s.hidden=s.id!==t});$$('[data-tab]').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===t));dessine();scrollTo(0,0)}

document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.tab)ouvre(d.tab);else if(d.compte){etat.compte=d.compte;dessine()}else if(d.vue){etat.vue=d.vue;dessine()}
  else if(d.pas){const p=periode(etat.ref);etat.ref=d.pas<0?avant(p).au:[plus(p.au,1),FIN].sort()[0];if(d.pas<0&&etat.ref<OPS[0].date)etat.ref=OPS[0].date;etat.n=80;dessine()}
  else if(d.cat){ouvre('operations',true);etat.cat=d.cat;etat.q='';$('#q').value='';dessine()}else if(d.op)ouvreOp(d.op);
  else if(d.q){etat.cat='';etat.q=d.q;$('#q').value=d.q;ouvre('operations',true)}else if('fermer' in d)fermeF()});
$('#classer').addEventListener('click',()=>{etat.cat='aclasser';etat.q='';ouvre('operations',true)});
$('#q').addEventListener('input',e=>{etat.q=e.target.value.trim();etat.n=80;dessine()});$('#o-cat').addEventListener('change',e=>{etat.cat=e.target.value;dessine()});$('#m-cat').addEventListener('change',e=>{etat.mcat=e.target.value;dessine()});$('#o-plus').addEventListener('click',()=>{etat.n+=80;dessine()});
$('#b-liste').addEventListener('change',e=>{const c=e.target.dataset.bud;if(!c)return;const m=lireMontant(e.target.value),b={...memoire.budgets};if(m>0)b[c]=m;else delete b[c];garde({budgets:b}).catch(()=>dit('L’enregistrement a échoué.',true))});
$('#b-propose').addEventListener('click',()=>{const M=moisDe(OPS,4).slice(0,-1);if(!M.length){$('#b-propose').textContent='Il faut au moins un mois complet';return}const b={...memoire.budgets};for(const c in CATS)if(CATS[c][1]==='d'&&!b[c]){const v=dep(OPS.filter(o=>o.cat===c&&M.includes(o.date.slice(0,7))))/M.length;if(v>=1000)b[c]=Math.ceil(v/1000)*1000}garde({budgets:b}).catch(()=>{})});
$('#feuille').addEventListener('click',e=>{if(e.target===$('#feuille'))fermeF()});
document.addEventListener('donnees',dessine);let large=innerWidth,att;addEventListener('resize',()=>{if(innerWidth===large)return;large=innerWidth;clearTimeout(att);att=setTimeout(dessine,120)});
