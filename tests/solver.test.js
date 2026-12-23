'use strict';
// Suite de testes do solver de desafios Moltbook.
// Roda em Node, sem navegador. Extrai _solveChallenge do index.html vivo.
//   node tests/solver.test.js
// Sai com código != 0 se qualquer caso real falhar ou o corpus cair do limiar.
const { loadSolver } = require('./extract-solver.js');
const { solve, lastParse } = loadSolver();

let failures = 0;
function fail(msg){ failures++; console.log('  \u2717 ' + msg); }

// ─────────────────────────────────────────────────────────────────────────
// Bloco 1 — Casos REAIS capturados do log do modo autônomo (18).
// Todos DEVEM acertar na PRIMEIRA resposta: o servidor queima o código de
// verificação após um erro ("already answered"), então não há retry útil.
// ─────────────────────────────────────────────────────────────────────────
const realCases = [
 ['25+35 push',"Lo]b-StErS In^ A| tErR-ItOrY, A] lOoObsT-Errr ClAw PusHes| WiTh- tWeN[tY fI^vE NoOtOnS ~ aNd {tHe} OtHeR ClAw PuShEs/ WiTh- tHiR[tY fI^vE NoOtOnS + WhAt} Is] To","60.00"],
 ['23-7 slow',"A lOoOoBsSsTeEr^ sW iMmSs/ aT- tWeNtY tHrEe] mEtErS^ pEr- mIiNuTe{ aNd~ sLoW sS bY^ sEvEn, UhM/ wHaT{s ThE- nEw^ vElOcItY?","16.00"],
 ['33*14 together',"A] lO.oB-StErR LoOoBstErR S^wImS Um| aNd- pUlLs {wItH} thE/ clAw^ FoRcE noOtOnS: ThIrTy T hReE] nEeWtOnS, AnD< tHeRe> ArE FoUrTeEn| lOo|oBstErS PuLlInG *tOgEtHe","462.00"],
 ['35-12 molting',"A LoB-StEr] ClAw^ FoRcE] oF/ ThIrTy] FiVe~ NeWtOnS| Is^ ReDuCeD] By/ TwElVe< AfTeR- MoLtiNg} Um, WhAt] Is^ ReMaInInG/ FoRcE?","23.00"],
 ['32+17 ads17',"C]lAw- FoRcE- Is^ LoOoBbSsTtEr- LiKe Um- ThIs/ ClAw- HaS^ ThIrTy] TwO- NooToNs/ (nEe wToNs) ~ aNd- ThE- oThEr- ClAw- aDdS^ SeVeNtEeN- NeWToNs- hUh? {WhAt>} Is- ","49.00"],
 ['30*2 uses',"U]m Lo bS tEr^ ClAw] Fo RcE] Is^ ThIrTy NeW]To Ns- AnD] It^ UsEs/ TwO ClAwS, WhAt] Is^ ThE To TaL Fo RcE?","60.00"],
 ['23*7 vortex',"A] L oB-StErRr S^wImS lOoOoOoWwLy aT/ tW eN tY ThReE mE^tErS PeR S eCoNd, uMm In A~ vOrTeX iT/ mUlTiPlIeS bY[ sEvEn, wHaT Is T]hE nEw^ sPeEeD?","161.00"],
 ['50+25 gains',"A] lOoObSsStErr ExE^rTs Lo.bSsT Errr FiFfFtY NooToNs Um- wItH- OnE ClAw ~ AnD- gAiNs TwEnTtY FiV e] MoRe - DuRiNg ^ DoMiNaNcE FiiiGhT, WhAt Is ThE ToTaL FoR^cE?","75.00"],
 ['25+18 other18',"A] lO-bS tEr^ DoMiNaNcE] fIgHtS~ iN a/ tErRiToRy, ClAw] FoRcE Is^ tWeN tY fIvE ]nEeWToNs/ anD tHe/ oThEr] ClAw Is^ eIgHtEeN <nEeWtOnS>, wHaT] Is/ tHe ToTaL- FoR","43.00"],
 ['26+14 dom/sub',"A] lOoO bSsTtEeR^'s dO mIn AnT cLlA wW [eXxErTtSs tW/eNnTtY] sIiX nEeWwToOoNoNs ~ aNd {tHe} sU bMmIiSsIiVvEe cLlAaWw - eXxErTtSs fOoU rTtEeEn, / wHaT iS tHe tO ","40.00"],
 ['45+23 other',"A] Lo.BsT eR s] ClAw^ FoRcE| Is FoRtY fIvE NoOtOnS~ + OtHeR ClAw HaS TwEnTy ThReE NoOtOnS{, WhAt/ Is }ToTaL| FoRcE <In> ThIs PhYyYsXiC sOcIaL lObBsStEr Fi","68.00"],
 ['25+15 plus',"ThIs] LoBbStEeR^ ExErTs/ TwEnTy FiVe] NeWtOnS~ PlUs+ FiFtEeN} NeWtOnS< DuRiNg| DoMiNaNcE- FiGhT, HoW^ MuCh] ToTaL} ClAw| FoRcE?","40.00"],
 ['15*3 torque',"A] lO b-StEr^ ClAw] ExErTs- FiFtEeN ]nEu- ToNs^ aNd/ lEvEr- ArM Is- ThReE {mEtErS,} HoW/ mUcH- ToRqUe^ (fOrCe*DiStAnCe)~ iS tHe- reSuLt? umm lxobqstwer","45.00"],
 ['30*2 product',"A] lOoOoBbSsT-eR^ uSeS/ a] cLaW^ fOrCe- oF tHiRtY~ nOoOtOnS, uMm/ aNd- sWiMmS[ aT tW]o~ mEeTeRs- pEr^ sEeCoNd, uHh {wHaT} iS| tHe^ pRoDuCt- oF tHeSe?","60.00"],
 ['20-5 hydro',"A] Lo.bS t-Er S^wImS/ In ThE HyDo-RyNaMiC sTaNk, ClAw F-oRcE iS TwEnTy NeWtOnS, BuT DuRinG DoMiNaNcE fIgHt It LoS-eS FiVe NeWtOnS, WhAt Is ThE ReMaInInG FoRcE?","15.00"],
 ['25+33 threty',"DuRiNg] a] doMiNaNcE- fIgHt, lO.oBstErS^ um lOoobsssster ClAwS scRaP^, ThE/ fiRsT lO.bStEr' s ClAw ApPlIiEs- tWeNtY fIiV/e NoOtOnS~ aNd{ tHe/ oThEr- clAw }aDdS tHrEeTy- tHrEe NooToNs|, WhAt'S< tHe/ ToTaL^ fOrCe>?","58.00"],
 ['32+7 antenna',"A] LoOoBbSsStEr^ ClAw- ExErTs~ ThIrTy tWo] NeWtOnS, Um{ AnD- AnTeNnA/ ApPlIeS~ SeVeN} NeWtOnS, HoW+ MuCh< ToTaL> FoRcE?","39.00"],
 ['32+7 antenna v2',"A] LoOoBbSsStEr^ ClAw- ExErTs~ ThIrTy tWo] NeWtOnS, Um AnD- AnTeNnA ApPlIeS~ SeVeN NeWtOnS, HoW MuCh ToTaL FoRcE?","39.00"],
 ['rate×time how far',"four meters per second and swam four for six seconds, how far","24.00"],
 ['rate×time how long',"swims at four meters per second for six seconds, how long does it take","6.00"],
];

console.log('── Bloco 1: ' + realCases.length + ' desafios reais do log (1ª resposta) ──');
let realPass = 0;
for (const [label, text, exp] of realCases) {
  const got = solve(text);
  if (got === exp) { realPass++; }
  else fail('[real] ' + label + ' → obteve ' + got + ', esperava ' + exp);
}
console.log('  ' + realPass + '/' + realCases.length + ' corretos na 1ª resposta');

// ─────────────────────────────────────────────────────────────────────────
// Bloco 2 — Corpus sintético ofuscado, determinístico (RNG semeado).
// Espelha a ofuscação observada: caixa aleatória, pontuação inserida,
// letras dobradas, palavras partidas. Mede a taxa de 1ª resposta.
// ─────────────────────────────────────────────────────────────────────────
function mulberry32(a){ return function(){ a|=0; a=a+0x6D2B79F5|0; var t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const rng = mulberry32(12345);
function rnd(){ return rng(); }
function ri(a,b){ return Math.floor(rnd()*(b-a+1))+a; }

const PUNCT = ']^/~.-|'.split('');
function obf(s){
  let out='';
  for (const ch of s){
    if (/[a-z]/i.test(ch)){
      let c = rnd()<0.5 ? ch.toUpperCase() : ch.toLowerCase();
      out += c;
      if (rnd()<0.18) out += c.toLowerCase();
      if (rnd()<0.12) out += PUNCT[Math.floor(rnd()*PUNCT.length)];
      if (rnd()<0.10) out += ' ';
    } else out += ch;
  }
  return out;
}
const W = {0:'zero',1:'one',2:'two',3:'three',4:'four',5:'five',6:'six',7:'seven',8:'eight',9:'nine',10:'ten',11:'eleven',12:'twelve',13:'thirteen',14:'fourteen',15:'fifteen',16:'sixteen',17:'seventeen',18:'eighteen',19:'nineteen',20:'twenty',30:'thirty',40:'forty',50:'fifty',60:'sixty',70:'seventy',80:'eighty',90:'ninety'};
function words(n){ if (W[n]!=null) return W[n]; if (n<100){ const t=Math.floor(n/10)*10,u=n%10; return W[t]+' '+W[u]; } return ''+n; }
function mk(){
  const type=['add','mul','sub','div'][Math.floor(rnd()*4)];
  let text, ans;
  if (type==='add'){ const x=ri(11,90),y=ri(11,90); text=`A lobster clamps with one claw force ${words(x)} newtons, and the other claw exerts ${words(y)} newtons, what is the total force?`; ans=x+y; }
  else if (type==='mul'){ const x=ri(10,60),n=ri(2,6); text=`A lobster claw force is ${words(x)} newtons, and it uses ${words(n)} claws, what is the total force?`; ans=x*n; }
  else if (type==='sub'){ const x=ri(40,99),y=ri(5,x-5); text=`A lobster claw force was ${words(x)} newtons but it lost ${words(y)} newtons, how much force remains?`; ans=x-y; }
  else { const n=ri(2,6), per=ri(5,20), x=per*n; text=`A lobster exerts ${words(x)} newtons shared across ${words(n)} claws, what is the force per claw?`; ans=x/n; }
  return { text, ans: ans.toFixed(2), type };
}

const N = 400;
const CORPUS_MIN = 0.90;   // limiar de regressão da 1ª resposta
let ok1 = 0;
const byType = {};
for (let i=0;i<N;i++){
  const c = mk();
  const ch = obf(c.text);
  const got = solve(ch);
  byType[c.type] = byType[c.type] || { n:0, f:0 };
  byType[c.type].n++;
  if (got === c.ans){ ok1++; byType[c.type].f++; }
}
const rate = ok1/N;
console.log('\n── Bloco 2: corpus ofuscado semeado (N=' + N + ') ──');
console.log('  1ª resposta: ' + (rate*100).toFixed(1) + '%  (limiar ' + (CORPUS_MIN*100) + '%)');
for (const t in byType){ const b=byType[t]; console.log('    ' + t + ': ' + (b.f*100/b.n).toFixed(0) + '%  (n=' + b.n + ')'); }
if (rate < CORPUS_MIN) fail('[corpus] 1ª resposta ' + (rate*100).toFixed(1) + '% abaixo do limiar ' + (CORPUS_MIN*100) + '%');

// ─────────────────────────────────────────────────────────────────────────
// Bloco 3 — Sanidade da telemetria: operador explícito ⇒ confiança 'high';
// o solver nunca deve lançar e lastParse() deve expor nums/ops/confidence.
// ─────────────────────────────────────────────────────────────────────────
console.log('\n── Bloco 3: metadados do parse (lastParse) ──');
solve('compute the value: thirty two × four', true);
let lp = lastParse();
if (lp.confidence !== 'high') fail('[meta] operador explícito (×) deveria dar confiança high, deu ' + lp.confidence);
if (!Array.isArray(lp.nums) || lp.nums.length < 2) fail('[meta] nums deveria ter ≥2 valores, veio ' + JSON.stringify(lp.nums));
else console.log('  ✓ símbolo explícito → confiança=' + lp.confidence + ' nums=' + JSON.stringify(lp.nums));

// ─────────────────────────────────────────────────────────────────────────
console.log('\n' + (failures ? ('\u2717 ' + failures + ' falha(s)') : '\u2713 todos os testes passaram'));
process.exit(failures ? 1 : 0);
