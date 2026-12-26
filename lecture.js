/* Lecture des exports bancaires (CSV, OFX) et classement automatique. Tout se passe sur l'appareil. */
const CATS={logement:['Logement et maison','d'],courses:['Courses','d'],transport:['Transport','d'],resto:['Restaurants et sorties','d'],enfant:['Enfant','d'],sante:['Santé','d'],loisirs:['Loisirs et voyages','d'],achats:['Achats','d'],abos:['Abonnements et télécom','d'],assurances:['Assurances et banque','d'],credits:['Crédits','d'],impots:['Impôts','d'],cadeaux:['Cadeaux et dons','d'],proches:['Virements à des proches','d'],retraits:['Retraits d’espèces','d'],aclasser:['À classer','?'],salaire:['Salaire','r'],apports:['Apports au compte commun','r'],revenus:['Autres revenus','r'],epargne:['Épargne et placements','e'],interne:['Entre mes comptes','n']};
const sansAccent=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();
const norme=s=>sansAccent(s).toUpperCase();
const REGLES=[
 ['cadeaux',/\bKDO|CADEAU|CAGNOTTE|POT COMMUN/],
 ['resto',/UBER ?\*? ?EATS|DELIVEROO|JUST ?EAT|MCDO|MC ?DONALD|BURGER|\bKFC\b|QUICK|RESTAU|BRASSERIE|PIZZ|SUSHI|KEBAB|TACOS|\bBAR\b|\bCAFE\b|STARBUCKS|ESTAMINET|BISTRO|CREPERIE|FRITERIE|\bPAUL\b|TRAITEUR|BOUILLON|FOODCOURT|\bBK\b|CROQUETTE|\bRESTO/],
 ['transport',/CARBURANT|STATION|\bDAC\b|TOTAL ?ENERGIES|\bTOTAL\b|\bESSO\b|\bSHELL\b|\bAVIA\b|\bBP\b|SNCF|OUIGO|TRAINLINE|BLABLA|\bUBER\b|\bBOLT\b|TAXI|RATP|ILEVIA|NAVIGO|PEAGE|SANEF|\bAPRR\b|VINCI AUTO|ULYS|PARKING|STATIONNEMENT|INDIGO|EFFIA|Q-?PARK|EASYPARK|PAYBYPHONE|FLOWBIRD|NORAUTO|FEU VERT|MIDAS|SPEEDY|GARAGE|CONTROLE TECHN|TESLA|IONITY/],
 ['epargne',/LIVRET|\bLDDS?\b|\bLEP\b|\bPEL\b|\bCEL\b|\bPEA\b|EPARGNE(?! ?(HAUTS|ILE|LOIRE|NORMANDIE|CEPAC))|ASSURANCE[- ]?VIE|TRADE REPUBLIC|FORTUNEO|\bPER\b|PLACEMENT|AMUNDI/],
 ['credits',/ECHEANCE|\bPRET\b|\bCREDIT (?!AGRICOLE|MUTUEL|DU NORD|LYONNAIS)|COFIDIS|CETELEM|SOFINCO|FRANFINANCE|ONEY|FLOA|\bALMA\b|KLARNA/],
 ['impots',/DGFIP|IMPOT|TRESOR PUBLIC|TAXE FONC|FINANCES PUBL|\bAMENDE/],
 ['assurances',/ASSUR|\bMAIF\b|\bMACIF\b|\bMAAF\b|\bMMA\b|\bGMF\b|MATMUT|\bAXA\b|ALLIANZ|INTERETS DEBITEURS|GROUPAMA|\bCOTISATION|FRAIS BANC|\bAGIOS\b|TENUE DE COMPTE|COMMISSION/],
 ['sante',/PHARMA|DOCTEUR|\bDR\b|MEDEC|DENT(?:AI|IS)|OPTIC|OPTIQUE|LABORATOIRE|\bLABO\b|HOPITAL|CLINIQUE|\bCHU\b|\bCHRU\b|CPAM|AMELI|DOCTOLIB|\bKINE\b|KINESI|OSTEO|MUTUELLE|SAGE[- ]FEMME|INFIRM/],
 ['enfant',/CRECHE|NOUNOU|PAJEMPLOI|AUBERT|VERTBAUDET|BEBE|JOUECLUB|JOUE CLUB|KING JOUET|PETIT BATEAU|SERGENT MAJOR|\bECOLE\b|PERISCO|CANTINE|PUERICULT/],
 ['abos',/NETFLIX|SPOTIFY|DEEZER|DISNEY|CANAL ?(\+|PLUS)|PRIME VIDEO|AMAZON PRIME|YOUTUBE|APPLE\.COM|ITUNES|GOOGLE|ICLOUD|OPENAI|ANTHROPIC|CLAUDE|\bFREE\b|\bORANGE\b|\bSFR\b|\bRED BY\b|BOUYGUES TEL|\bSOSH\b|ABONNEMENT|BASIC[- ]?FIT|FITNESS|AUDIBLE|ZAPIER|MICROSOFT/],
 ['logement',/\bEDF\b|ENGIE|TOTALENERGIES ELEC|VEOLIA|\bSUEZ\b|ILEO|\bEAU\b|\bEAUX\b|\bGAZ\b|LOYER|SYNDIC|COPRO|FONCIA|NEXITY|LEROY MERLIN|CASTORAMA|BRICO|\bIKEA\b|CONFORAMA|\bBUT\b|MAISONS DU MONDE|JARDINERIE|TRUFFAUT|JARDILAND|MR ?BRICOLAGE|POINT P|ELECTRO DEPOT|ZARA HOME|REDOUTE|SCREWFIX|SWEEEK|IMMO|COUVREUR|CUISINISTE|TAPISSIER/],
 ['courses',/CARREFOUR|AUCHAN|LECLERC|\bCOURSES?\b|\bLIDL\b|\bALDI\b|INTERMARCHE|MONOPRIX|FRANPRIX|CASINO|SUPER ?U|HYPER ?U|U EXPRESS|\bMATCH\b|\bCORA\b|PICARD|BIOCOOP|GRAND FRAIS|SUPERMARCHE|EPICERIE|BOULANG|PATISS|BOUCHER|PRIMEUR|FROMAG|\bMARCHE\b|\bNATURALIA\b|TOO GOOD/],
 ['loisirs',/CINEMA|KINEPOLIS|\bUGC\b|PATHE|THEATRE|CONCERT|TICKET|BILLET|MUSEE|BOOKING|AIRBNB|HOTEL|CAMPING|AIR FRANCE|RYANAIR|EASYJET|TRANSAVIA|DECATHLON|INTERSPORT|STEAM|NINTENDO|PLAYSTATION|XBOX|ANKAMA|MICROMANIA|GAMESPLANET|PISCINE|GARMIN|NTMF|LIBRAIRIE|CULTURA/],
 ['achats',/AMAZON|\bFNAC\b|DARTY|BOULANGER|CDISCOUNT|VINTED|LEBONCOIN|ZALANDO|\bZARA\b|\bH ?& ?M\b|KIABI|CELIO|JULES|UNIQLO|PRIMARK|SEPHORA|NOCIBE|\bACTION\b|\bHETM|\bGIFI\b|\bTEMU\b|SHEIN|ALIEXPRESS|PAYPAL|COIFF|GALERIES|ETSY|RITUALS|NIKE|ADIDAS/],
 ['cadeaux',/FLEUR|INTERFLORA|\bDON\b|CROIX ROUGE|RESTOS DU COEUR|UNICEF|LEETCHI|CAGNOTTE/],
 ['retraits',/RETRAIT|\bDAB\b|\bGAB\b/]];
/* Catégories de la banque : les plus sûres passent avant le libellé, les autres après */
const SURS=[['transport',/carburant|peage|parking/],['logement',/^energie/]];
const INDICES=[['courses',/aliment|supermarch|courses/],['resto',/restaurant|bars/],['assurances',/assurance|frais banc|agios/],['sante',/sante|medec|pharma|optique/],['loisirs',/loisir|voyage|sport|culture|hebergement|divertissement|\bclub/],['transport',/transport|\bauto\b|vehicule|entretien - repar|taxi|metro/],['credits',/credit|emprunt/],['logement',/logement|habitation|maison(?!.*tele)|loyer|bricolage|mobilier|travaux/],['enfant',/scolar|garde d.enfant/],['abos',/abonnement|telephon|internet|multimedia/],['impots',/impot|taxe/],['cadeaux',/\bdons\b|cadeau/],['epargne',/epargne|placement/],['achats',/shopping|habillement|vetement|achat|equipement|electronique|livres|bien-etre|tabac|vie quotidienne/],['retraits',/retrait|especes/]];
function classe(lib,montant,indice,nom,compte){
  const l=norme(lib),L=l+' '+norme(nom),i=sansAccent(indice).toLowerCase();
  const avoir=/^AVOIR\b/.test(l),proche=/^VIR(EMENT)? ((INST|SEPA) (M|MR|MME|MLLE) |VIREMENT DE )/.test(l);
  if(montant>0){if(/SALAIRE|\bPAIE\b|\bPAYE\b|REMUNERATION/.test(L))return 'salaire';if(/\bCAF\b|FRANCE TRAVAIL|POLE EMPLOI|DIVIDENDE|INTERETS|^REM(ISE)? CH/.test(L))return 'revenus';if(proche)return 'proches'}
  const virement=/^(VIR|VIREMENT)\b/.test(l),nomme=/^VIR(EMENT)? (SEPA|INST)/.test(l);
  if(/^VIR(EMENT)? (VIREMENT )?(INTERNE )?DEPUIS\b/.test(l)){if(/DEPUIS (LE |MON )?(LIVRET|LDD|LEP|PEL|CEL)/.test(l))return 'epargne';if(compte==='commun'&&montant>0&&!/DEPUIS COMPTE (COURANT|COMMUN)/.test(l))return 'apports'}
  if(/^VIR(EMENT)? (VIREMENT )?(INTERNE )?DEPUIS\b/.test(l))return compte==='commun'&&montant<0?'aclasser':'interne';
  if(montant<0||avoir)for(const [c,r] of SURS)if(r.test(i))return c;
  for(const [c,r] of REGLES)if(r.test(L)){if(nomme&&montant<0&&!['epargne','logement','impots','credits','assurances'].includes(c))continue;if(montant>0&&virement&&!['sante','epargne','assurances','impots'].includes(c))return 'revenus';return c}
  if(i&&(montant<0||avoir))for(const [c,r] of INDICES)if(r.test(i))return c;
  return montant>0&&virement?'revenus':'aclasser'}
/* Nom lisible du commerçant, sans date, numéro de carte ni référence */
function nomDe(lib){
  let s=sansAccent(lib).replace(/\b(PAIEMENT|ACHAT|FACTURE)?\s*(PAR )?(CARTE|CB)\b[\s*:]*(X?\d{4}\b)?/gi,' ').replace(/^(PRLV|PRELEVEMENT|VIR|VIREMENT|AVOIR|RETRAIT DAB)\b( (SEPA|EN VOTRE FAVEUR|INST|INSTANTANE|EUROPEEN|RECU|EMIS|PERMANENT|FAVEUR|DE|A|VERS)\b)*/i,m=>/^VIR/i.test(m)?'Virement ':/^RETRAIT/i.test(m)?'Retrait ':' ');
  s=s.replace(/^\s*(SQ|SUMUP|MGP|HPY|SNP|ZETTLE|MOL|ADEO) ?_?\*/i,' ').replace(/\b(DU|LE) \d{6}\b/gi,' ').replace(/\b\d{1,2}[\/.-]\d{1,2}([\/.-]\d{2,4})?\b/g,' ').replace(/\b(DU|LE) (?=\s|$)/gi,' ').replace(/\b[A-Z]*\d[A-Z\d]{4,}\b/gi,' ').replace(/[*_|]+/g,' ').replace(/\s+/g,' ').replace(/^[\s:.-]+|[\s:.-]+$/g,'').trim();
  s=s.replace(/^Virement virement/i,'Virement');
  if(s.length<2)s=sansAccent(lib);
  return s.slice(0,42).toLowerCase().replace(/(^|[\s'-])([a-z])/g,(m,a,b)=>a+b.toUpperCase())}
const cleNom=n=>norme(n).replace(/\d+/g,'').replace(/\s+/g,' ').trim();

const lireMontant=v=>{let s=String(v??'').replace(/[−–]/g,'-').replace(/[^\d,.\-+]/g,'');if(!/\d/.test(s))return null;const c=s.lastIndexOf(','),p=s.lastIndexOf('.');if(c>p)s=s.replace(/\./g,'').replace(',','.');else if(p>c)s=s.replace(/,/g,'');const n=Number(s.replace(/-$/,''));return Number.isFinite(n)?Math.round(n*100):null};
const lireDate=v=>{const s=String(v??'').trim();let m=s.match(/^(\d{4})-?(\d{2})-?(\d{2})/),a,b,c;if(m)[,a,b,c]=m;else{m=s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/);if(!m)return null;[,c,b,a]=m;if(a.length===2)a='20'+a}
  const d=`${a}-${b.padStart(2,'0')}-${c.padStart(2,'0')}`,t=new Date(d+'T12:00:00Z');return !isNaN(t)&&t.toISOString().slice(0,10)===d?d:null};
function decoupe(t,sep){const R=[];let l=[],c='',q=false;for(let i=0;i<t.length;i++){const x=t[i];if(q){if(x==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=x}else if(x==='"'&&!c.trim()){q=true;c=''}else if(x===sep){l.push(c.trim());c=''}else if(x==='\n'||x==='\r'){if(x==='\r'&&t[i+1]==='\n')i++;l.push(c.trim());if(l.some(Boolean))R.push(l);l=[];c=''}else c+=x}l.push(c.trim());if(l.some(Boolean))R.push(l);return R}
function lireCSV(t){
  const lignes=t.split(/\r?\n/).slice(0,40).join('\n'),sep=[';','\t',','].map(s=>[s,decoupe(lignes,s).filter(l=>l.length>=3).length]).sort((a,b)=>b[1]-a[1])[0][0],R=decoupe(t,sep);
  const H=c=>sansAccent(c).toLowerCase().replace(/[^a-z ]/g,'');let ih=R.findIndex(l=>{const h=l.map(H);return h.some(x=>/^date/.test(x))&&h.some(x=>/montant|amount|debit|credit|^solde$/.test(x)&&!/date/.test(x))}),col;
  if(ih>=0){const h=R[ih].map(H),f=(...r)=>{for(const x of r){const i=h.findIndex(y=>x.test(y));if(i>=0)return i}return -1};
    col={date:f(/^date ?op/,/^date (de )?l?operation/,/^date d ?operation/,/^date.*compta/,/^date(?!.*valeur|val)/,/^date/),lib:f(/^label$/,/^libelle$/,/libelle simpl/,/libell/,/description|intitul|designation|detail|nature|tiers/),mt:f(/^(montant|amount)/,h.filter(x=>x==='solde').length>1?/^solde$/:/^-$/),deb:f(/^debit/),cre:f(/^credit/),nom:f(/^supplier/,/^libelle suggere/),cat:f(/^categor(ie|y)$/,/^categor/),cpt:f(/^accountnum/,/^numero (de )?compte/),dev:f(/^devise|^currency/)}}
  else{const nb=i=>R.filter(l=>lireDate(l[i])).length,dc=[0,1,2,3].sort((a,b)=>nb(b)-nb(a)||a-b)[0],e=R.filter(l=>l.length>=3&&lireDate(l[dc])).slice(0,30);if(!e.length)throw new Error('Je ne trouve ni date ni montant dans ce fichier. Envoie-le à Claude pour qu’il le prépare.');
    const n=Math.max(...e.map(l=>l.length)),I=[...Array(n).keys()],date=dc,mt=I.filter(i=>i!==date&&e.every(l=>/^[-+]?[\d\s.,]+(€|EUR)?$/.test(l[i]||'')&&lireMontant(l[i])!=null)&&e.some(l=>/[.,]\d{2}\b/.test(l[i])))[0],lib=I.filter(i=>i!==date&&i!==mt).map(i=>[i,e.reduce((s,l)=>s+(/[a-z]{3}/i.test(l[i]||'')?l[i].length:0),0)]).sort((a,b)=>b[1]-a[1])[0]?.[0]??-1;
    col={date:date??-1,mt:mt??-1,lib,deb:-1,cre:-1,nom:-1,cat:-1,cpt:-1,dev:-1};ih=-1}
  if(col.date<0||col.lib<0||(col.mt<0&&col.deb<0&&col.cre<0))throw new Error('Je ne reconnais pas les colonnes de ce fichier. Envoie-le à Claude pour qu’il le prépare.');
  const ops=[];let rate=0;for(const l of R.slice(ih+1)){const date=lireDate(l[col.date]);let m=null;if(col.mt>=0)m=lireMontant(l[col.mt]);if(m==null&&(col.deb>=0||col.cre>=0)){const d=lireMontant(l[col.deb]),c=lireMontant(l[col.cre]);if(d||c)m=c?Math.abs(c):-Math.abs(d)}
    const lib=(l[col.lib]||'').replace(/\s+/g,' ');if(!date||m==null||!lib){if(date||m!=null&&l.length>2)rate++;continue}if(!m)continue;
    ops.push({date,lib,montant:m,nom:/^(carte|prlv|vir|virement|retrait|avoir)\b/i.test(l[col.nom]||'')?'':l[col.nom]||'',indice:l[col.cat]||'',num:(l[col.cpt]||'').replace(/\W/g,'').slice(-4)})}
  return {ops,rate}}
function lireOFX(t){const v=(b,k)=>(b.match(new RegExp('<'+k+'>([^<\\r\\n]*)','i'))||[])[1]?.trim()||'',des=s=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&'),ops=[];let rate=0;
  for(const p of t.split(/<STMTRS>|<CCSTMTRS>/i).slice(1)){const num=v(p,'ACCTID').slice(-4);for(const b of p.split(/<STMTTRN>/i).slice(1)){const date=lireDate(v(b,'DTPOSTED')),montant=lireMontant(v(b,'TRNAMT')),lib=des([v(b,'NAME'),v(b,'MEMO')].filter((x,i,a)=>x&&a.indexOf(x)===i).join(' ')).replace(/\s+/g,' ');if(!date||montant==null||!lib){rate++;continue}if(montant)ops.push({date,lib,montant,nom:'',indice:'',num})}}
  return {ops,rate}}
/* Fichiers contenus dans un zip : beaucoup de banques envoient l'export ainsi */
async function dezippe(f){const b=new Uint8Array(await f.arrayBuffer()),v=new DataView(b.buffer);let e=b.length-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw new Error('ce zip est abîmé.');const R=[];let p=v.getUint32(e+16,true);
  for(let n=v.getUint16(e+10,true);n--;){if(v.getUint32(p,true)!==0x02014b50)throw new Error('ce zip est abîmé.');const m=v.getUint16(p+10,true),t=v.getUint32(p+20,true),g=v.getUint32(p+24,true),ln=v.getUint16(p+28,true),d=v.getUint32(p+42,true),nom=new TextDecoder().decode(b.subarray(p+46,p+46+ln)),chiffre=v.getUint16(p+8,true)&1;p+=46+ln+v.getUint16(p+30,true)+v.getUint16(p+32,true);
    if(!/\.(csv|ofx|txt|json)$/i.test(nom)||/__MACOSX/.test(nom))continue;if(chiffre)throw new Error('ce zip est protégé par un mot de passe.');if(g>3e7)throw new Error('ce fichier est trop lourd.');const q=d+30+v.getUint16(d+26,true)+v.getUint16(d+28,true),x=b.slice(q,q+t);R.push(new File([m?await new Response(new Blob([x]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer():x],nom.split('/').at(-1)))}
  if(!R.length)throw new Error('ce zip ne contient aucun export CSV ou OFX.');return R}
async function texteDe(f){const b=await f.arrayBuffer();try{return new TextDecoder('utf-8',{fatal:true}).decode(b).replace(/^\ufeff/,'')}catch{return new TextDecoder('windows-1252').decode(b)}}
function lireBanque(t){const r=/<OFX>|OFXHEADER/i.test(t.slice(0,3000))?lireOFX(t):lireCSV(t);if(!r.ops.length)throw new Error('Aucune opération trouvée dans ce fichier.');return r}
