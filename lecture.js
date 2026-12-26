/* Lecture des exports bancaires (CSV, OFX) et classement automatique. Tout se passe sur l'appareil. */
const CATS={logement:['Logement et maison','d'],courses:['Courses','d'],transport:['Transport','d'],resto:['Restaurants et sorties','d'],enfant:['Enfant','d'],sante:['Santé','d'],loisirs:['Loisirs et voyages','d'],achats:['Achats','d'],abos:['Abonnements et télécom','d'],assurances:['Assurances et banque','d'],credits:['Crédits','d'],impots:['Impôts','d'],cadeaux:['Cadeaux et dons','d'],retraits:['Retraits d’espèces','d'],aclasser:['À classer','?'],salaire:['Salaire','r'],revenus:['Autres revenus','r'],epargne:['Épargne et placements','e'],interne:['Entre mes comptes','n']};
const sansAccent=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();
const norme=s=>sansAccent(s).toUpperCase();
const REGLES=[
 ['resto',/UBER ?\*? ?EATS|DELIVEROO|JUST ?EAT|MCDO|MC ?DONALD|BURGER|\bKFC\b|QUICK|RESTAU|BRASSERIE|PIZZ|SUSHI|KEBAB|TACOS|\bBAR\b|\bCAFE\b|STARBUCKS|ESTAMINET|BISTRO|CREPERIE|FRITERIE|\bPAUL\b|TRAITEUR/],
 ['transport',/CARBURANT|STATION|\bDAC\b|TOTAL ?ENERGIES|\bTOTAL\b|\bESSO\b|\bSHELL\b|\bAVIA\b|\bBP\b|SNCF|OUIGO|TRAINLINE|BLABLA|\bUBER\b|\bBOLT\b|TAXI|RATP|ILEVIA|NAVIGO|PEAGE|SANEF|\bAPRR\b|VINCI AUTO|ULYS|PARKING|INDIGO|EFFIA|Q-?PARK|EASYPARK|PAYBYPHONE|FLOWBIRD|NORAUTO|FEU VERT|MIDAS|SPEEDY|GARAGE|CONTROLE TECHN|TESLA|IONITY/],
 ['epargne',/LIVRET|\bLDDS?\b|\bLEP\b|\bPEL\b|\bCEL\b|\bPEA\b|EPARGNE(?! ?(HAUTS|ILE|LOIRE|NORMANDIE|CEPAC))|ASSURANCE[- ]?VIE|TRADE REPUBLIC|FORTUNEO|\bPER\b|PLACEMENT/],
 ['credits',/ECHEANCE|\bPRET\b|\bCREDIT (?!AGRICOLE|MUTUEL|DU NORD|LYONNAIS)|COFIDIS|CETELEM|SOFINCO|FRANFINANCE|ONEY|FLOA|\bALMA\b|KLARNA/],
 ['impots',/DGFIP|IMPOT|TRESOR PUBLIC|TAXE FONC|FINANCES PUBL|\bAMENDE/],
 ['sante',/PHARMA|DOCTEUR|\bDR\b|MEDEC|DENT(?:AI|IS)|OPTIC|OPTIQUE|LABORATOIRE|\bLABO\b|HOPITAL|CLINIQUE|\bCHU\b|\bCHRU\b|CPAM|AMELI|DOCTOLIB|KINE|OSTEO|MUTUELLE|SAGE[- ]FEMME|INFIRM/],
 ['enfant',/CRECHE|NOUNOU|PAJEMPLOI|AUBERT|VERTBAUDET|BEBE|JOUECLUB|JOUE CLUB|KING JOUET|PETIT BATEAU|SERGENT MAJOR|\bECOLE\b|PERISCO|CANTINE|PUERICULT/],
 ['assurances',/ASSUR|\bMAIF\b|\bMACIF\b|\bMAAF\b|\bMMA\b|\bGMF\b|MATMUT|\bAXA\b|ALLIANZ|GROUPAMA|\bCOTISATION|FRAIS BANC|\bAGIOS\b|TENUE DE COMPTE|COMMISSION/],
 ['abos',/NETFLIX|SPOTIFY|DEEZER|DISNEY|CANAL ?(\+|PLUS)|PRIME VIDEO|AMAZON PRIME|YOUTUBE|APPLE\.COM|ITUNES|GOOGLE|ICLOUD|OPENAI|ANTHROPIC|CLAUDE|\bFREE\b|\bORANGE\b|\bSFR\b|\bRED BY\b|BOUYGUES TEL|\bSOSH\b|ABONNEMENT|BASIC[- ]?FIT|FITNESS|AUDIBLE|ZAPIER|MICROSOFT/],
 ['logement',/\bEDF\b|ENGIE|TOTALENERGIES ELEC|VEOLIA|\bSUEZ\b|ILEO|\bEAU\b|\bEAUX\b|\bGAZ\b|LOYER|SYNDIC|COPRO|FONCIA|NEXITY|LEROY MERLIN|CASTORAMA|BRICO|\bIKEA\b|CONFORAMA|\bBUT\b|MAISONS DU MONDE|JARDINERIE|TRUFFAUT|JARDILAND|MR ?BRICOLAGE|POINT P|ELECTRO DEPOT/],
 ['courses',/CARREFOUR|AUCHAN|LECLERC|\bLIDL\b|\bALDI\b|INTERMARCHE|MONOPRIX|FRANPRIX|CASINO|SUPER ?U|HYPER ?U|U EXPRESS|MATCH|\bCORA\b|PICARD|BIOCOOP|GRAND FRAIS|SUPERMARCHE|EPICERIE|BOULANG|PATISS|BOUCHER|PRIMEUR|FROMAG|MARCHE|\bNATURALIA\b|TOO GOOD/],
 ['loisirs',/CINEMA|KINEPOLIS|\bUGC\b|PATHE|THEATRE|CONCERT|TICKET|BILLET|MUSEE|BOOKING|AIRBNB|HOTEL|CAMPING|AIR FRANCE|RYANAIR|EASYJET|TRANSAVIA|DECATHLON|INTERSPORT|STEAM|NINTENDO|PLAYSTATION|XBOX|ANKAMA|MICROMANIA|PISCINE|GARMIN|NTMF|LIBRAIRIE|CULTURA/],
 ['achats',/AMAZON|\bFNAC\b|DARTY|BOULANGER|CDISCOUNT|VINTED|LEBONCOIN|ZALANDO|\bZARA\b|\bH ?& ?M\b|KIABI|CELIO|JULES|UNIQLO|PRIMARK|SEPHORA|NOCIBE|ACTION|\bGIFI\b|\bTEMU\b|SHEIN|ALIEXPRESS|PAYPAL|COIFF|GALERIES|ETSY|RITUALS|NIKE|ADIDAS/],
 ['cadeaux',/FLEUR|INTERFLORA|\bDON\b|CROIX ROUGE|RESTOS DU COEUR|UNICEF|LEETCHI|CAGNOTTE/],
 ['retraits',/RETRAIT|\bDAB\b|\bGAB\b/]];
/* Catégories de certaines banques, utilisées seulement si le libellé n'a rien donné */
const INDICES=[['courses',/aliment|supermarch|courses/],['resto',/restaurant|bars|sorties/],['transport',/transport|carburant|auto|peage|parking|vehicule/],['credits',/credit|emprunt/],['logement',/logement|habitation|maison|energie|loyer/],['sante',/sante|medec|pharma/],['enfant',/enfant|scolar/],['abos',/abonnement|telephon|internet|multimedia/],['assurances',/assurance|frais banc/],['impots',/impot|taxe/],['loisirs',/loisir|voyage|sport|culture/],['epargne',/epargne|placement/],['achats',/shopping|habillement|achat|equipement/],['retraits',/retrait|especes/]];
function classe(lib,montant,indice){
  const L=norme(lib);
  if(montant>0){if(/SALAIRE|\bPAIE\b|\bPAYE\b|REMUNERATION/.test(L))return 'salaire';if(/\bCAF\b|FRANCE TRAVAIL|POLE EMPLOI|DIVIDENDE|INTERETS/.test(L))return 'revenus'}
  const virement=/^(VIR|VIREMENT)\b/.test(L);
  for(const [c,r] of REGLES)if(r.test(L)){if(virement&&montant<0&&!['epargne','logement','impots','credits','assurances'].includes(c))continue;if(montant>0&&virement&&!['sante','epargne','assurances','impots'].includes(c))return 'revenus';return c}
  const i=sansAccent(indice).toLowerCase();if(i&&montant<0)for(const [c,r] of INDICES)if(r.test(i))return c;
  return montant>0&&virement?'revenus':'aclasser'}
/* Nom lisible du commerçant, sans date, numéro de carte ni référence */
function nomDe(lib){
  let s=sansAccent(lib).replace(/\b(PAIEMENT|ACHAT|FACTURE)?\s*(PAR )?(CARTE|CB)\b[\s*:]*(X?\d{4}\b)?/gi,' ').replace(/^(PRLV|PRELEVEMENT|VIR|VIREMENT|AVOIR|RETRAIT DAB)\b( (SEPA|EN VOTRE FAVEUR|INST|INSTANTANE|EUROPEEN|RECU|EMIS|PERMANENT|FAVEUR|DE|A|VERS)\b)*/i,m=>/^VIR/i.test(m)?'Virement ':/^RETRAIT/i.test(m)?'Retrait ':' ');
  s=s.replace(/\b(DU|LE) \d{6}\b/gi,' ').replace(/\b\d{1,2}[\/.-]\d{1,2}([\/.-]\d{2,4})?\b/g,' ').replace(/\b(DU|LE) (?=\s|$)/gi,' ').replace(/\b[A-Z]*\d[A-Z\d]{4,}\b/gi,' ').replace(/[*_|]+/g,' ').replace(/\s+/g,' ').replace(/^[\s:.-]+|[\s:.-]+$/g,'').trim();
  if(s.length<2)s=sansAccent(lib);
  return s.slice(0,42).toLowerCase().replace(/(^|[\s'-])([a-z])/g,(m,a,b)=>a+b.toUpperCase())}
const cleNom=n=>norme(n).replace(/\d+/g,'').replace(/\s+/g,' ').trim();

const lireMontant=v=>{let s=String(v??'').replace(/[−–]/g,'-').replace(/[^\d,.\-+]/g,'');if(!/\d/.test(s))return null;const c=s.lastIndexOf(','),p=s.lastIndexOf('.');if(c>p)s=s.replace(/\./g,'').replace(',','.');else if(p>c)s=s.replace(/,/g,'');const n=Number(s.replace(/-$/,''));return Number.isFinite(n)?Math.round(n*100):null};
const lireDate=v=>{const s=String(v??'').trim();let m=s.match(/^(\d{4})-?(\d{2})-?(\d{2})/),a,b,c;if(m)[,a,b,c]=m;else{m=s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/);if(!m)return null;[,c,b,a]=m;if(a.length===2)a='20'+a}
  const d=`${a}-${b.padStart(2,'0')}-${c.padStart(2,'0')}`,t=new Date(d+'T12:00:00Z');return !isNaN(t)&&t.toISOString().slice(0,10)===d?d:null};
function decoupe(t,sep){const R=[];let l=[],c='',q=false;for(let i=0;i<t.length;i++){const x=t[i];if(q){if(x==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=x}else if(x==='"'&&!c.trim()){q=true;c=''}else if(x===sep){l.push(c.trim());c=''}else if(x==='\n'||x==='\r'){if(x==='\r'&&t[i+1]==='\n')i++;l.push(c.trim());if(l.some(Boolean))R.push(l);l=[];c=''}else c+=x}l.push(c.trim());if(l.some(Boolean))R.push(l);return R}
function lireCSV(t){
  const lignes=t.split(/\r?\n/).slice(0,40).join('\n'),sep=[';','\t',','].map(s=>[s,decoupe(lignes,s).filter(l=>l.length>=3).length]).sort((a,b)=>b[1]-a[1])[0][0],R=decoupe(t,sep);
  const H=c=>sansAccent(c).toLowerCase().replace(/[^a-z ]/g,'');let ih=R.findIndex(l=>{const h=l.map(H);return h.some(x=>/^date/.test(x))&&h.some(x=>/montant|amount|debit|credit/.test(x)&&!/date/.test(x))}),col;
  if(ih>=0){const h=R[ih].map(H),f=(...r)=>{for(const x of r){const i=h.findIndex(y=>x.test(y));if(i>=0)return i}return -1};
    col={date:f(/^date ?op/,/^date (de )?l?operation/,/^date d ?operation/,/^date.*compta/,/^date(?!.*valeur|val)/,/^date/),lib:f(/^label$/,/^libelle$/,/libelle simpl/,/libell/,/description|intitul|designation|detail|nature|tiers/),mt:f(/^(montant|amount)/),deb:f(/^debit/),cre:f(/^credit/),nom:f(/^supplier/),cat:f(/^categoryparent/,/^categor/),cpt:f(/^accountnum/),dev:f(/^devise|^currency/)}}
  else{const nb=i=>R.filter(l=>lireDate(l[i])).length,dc=[0,1,2,3].sort((a,b)=>nb(b)-nb(a)||a-b)[0],e=R.filter(l=>l.length>=3&&lireDate(l[dc])).slice(0,30);if(!e.length)throw new Error('Je ne trouve ni date ni montant dans ce fichier. Envoie-le à Claude pour qu’il le prépare.');
    const n=Math.max(...e.map(l=>l.length)),I=[...Array(n).keys()],date=dc,mt=I.filter(i=>i!==date&&e.every(l=>/^[-+]?[\d\s.,]+(€|EUR)?$/.test(l[i]||'')&&lireMontant(l[i])!=null)&&e.some(l=>/[.,]\d{2}\b/.test(l[i]))).at(-1),lib=I.filter(i=>i!==date&&i!==mt).map(i=>[i,e.reduce((s,l)=>s+(/[a-z]{3}/i.test(l[i]||'')?l[i].length:0),0)]).sort((a,b)=>b[1]-a[1])[0]?.[0]??-1;
    col={date:date??-1,mt:mt??-1,lib,deb:-1,cre:-1,nom:-1,cat:-1,cpt:-1,dev:-1};ih=-1}
  if(col.date<0||col.lib<0||(col.mt<0&&col.deb<0&&col.cre<0))throw new Error('Je ne reconnais pas les colonnes de ce fichier. Envoie-le à Claude pour qu’il le prépare.');
  const ops=[];let rate=0;for(const l of R.slice(ih+1)){const date=lireDate(l[col.date]);let m=null;if(col.mt>=0)m=lireMontant(l[col.mt]);if(m==null&&(col.deb>=0||col.cre>=0)){const d=lireMontant(l[col.deb]),c=lireMontant(l[col.cre]);if(d||c)m=c?Math.abs(c):-Math.abs(d)}
    const lib=(l[col.lib]||'').replace(/\s+/g,' ');if(!date||m==null||!lib){if(date||m!=null&&l.length>2)rate++;continue}if(!m)continue;
    ops.push({date,lib,montant:m,nom:l[col.nom]||'',indice:l[col.cat]||'',num:(l[col.cpt]||'').replace(/\W/g,'').slice(-4)})}
  return {ops,rate}}
function lireOFX(t){const v=(b,k)=>(b.match(new RegExp('<'+k+'>([^<\\r\\n]*)','i'))||[])[1]?.trim()||'',des=s=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&'),ops=[];let rate=0;
  for(const p of t.split(/<STMTRS>|<CCSTMTRS>/i).slice(1)){const num=v(p,'ACCTID').slice(-4);for(const b of p.split(/<STMTTRN>/i).slice(1)){const date=lireDate(v(b,'DTPOSTED')),montant=lireMontant(v(b,'TRNAMT')),lib=des([v(b,'NAME'),v(b,'MEMO')].filter((x,i,a)=>x&&a.indexOf(x)===i).join(' ')).replace(/\s+/g,' ');if(!date||montant==null||!lib){rate++;continue}if(montant)ops.push({date,lib,montant,nom:'',indice:'',num})}}
  return {ops,rate}}
async function texteDe(f){const b=await f.arrayBuffer();try{return new TextDecoder('utf-8',{fatal:true}).decode(b).replace(/^\ufeff/,'')}catch{return new TextDecoder('windows-1252').decode(b)}}
function lireBanque(t){const r=/<OFX>|OFXHEADER/i.test(t.slice(0,3000))?lireOFX(t):lireCSV(t);if(!r.ops.length)throw new Error('Aucune opération trouvée dans ce fichier.');return r}
