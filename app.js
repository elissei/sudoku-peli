import { generate, isSolved, peers, LEVELS } from './game.js';
const $=id=>document.getElementById(id);
const theme=$('theme'), systemDark=matchMedia('(prefers-color-scheme: dark)');
let themeChoice;
try { themeChoice=localStorage.getItem('sudoku-theme'); } catch {}
function renderTheme(){
 const dark=themeChoice==='dark'||(themeChoice!=='light'&&systemDark.matches);
 document.documentElement.dataset.theme=dark?'dark':'light';
 document.querySelector('meta[name=theme-color]').content=dark?'#171819':'#f4f5fa';
 theme.setAttribute('aria-pressed',String(dark));
}
theme.onclick=()=>{themeChoice=theme.getAttribute('aria-pressed')==='true'?'light':'dark';try{localStorage.setItem('sudoku-theme',themeChoice)}catch{}renderTheme()};
systemDark.addEventListener('change',renderTheme);renderTheme();

const home=$('home'), game=$('game'), board=$('board'), pad=$('pad'), level=$('level'), status=$('status'), timer=$('timer');
const cells=[], keys=[], saveKey='sudoku-fi-v1';
const levelNames={easy:'Helppo', medium:'Keskitaso', hard:'Vaikea', expert:'Erittäin vaikea', extreme:'Äärimmäinen'};
const levelNotes={easy:'Etsi ruudut, joihin sopii vain yksi numero.',medium:'Etsi myös numeron ainoa paikka riviltä, sarakkeesta tai alueelta.',hard:'Rajaa vaihtoehtoja myös ruuturyhmien avulla.',expert:'Ratkaisu vaatii pidemmälle vietyä ehdokkaiden rajaamista.',extreme:'Vaativatkin ehdokkaiden rajaukset voivat pysähtyä. Ratkaisuja on silti vain yksi.'};
let puzzle,solution,values,selected=0,activeLevel,mistakes=0,screen='home';
let elapsedMs=0,runningSince=null;

function gameState(){return mistakes>=3?'lost':values&&isSolved(values)?'won':'active'}
const canContinue=()=>!!puzzle&&gameState()==='active';
const finishedDigit=n=>values.reduce((count,v,i)=>count+(v===n&&solution[i]===n?1:0),0)===9;
function elapsed(){return elapsedMs+(runningSince===null?0:Math.max(0,performance.now()-runningSince))}
function renderClock(){
 const seconds=Math.floor(elapsed()/1000), hours=Math.floor(seconds/3600);
 const parts=[Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0'));
 timer.textContent=(hours?hours+':':'')+parts.join(':');
}
function pauseClock(){elapsedMs=elapsed();runningSince=null;renderClock()}
function resumeClock(){if(runningSince===null&&screen==='game'&&!document.hidden&&gameState()==='active')runningSince=performance.now();renderClock()}
function save(){if(!puzzle)return;try{localStorage.setItem(saveKey,JSON.stringify({puzzle,solution,values,level:activeLevel,elapsedMs:Math.floor(elapsed()),mistakes}))}catch{}}
function load(){
 try{
  const s=JSON.parse(localStorage.getItem(saveKey));
  if(!s||!Object.hasOwn(LEVELS,s.level)||!isSolved(s.solution)||![s.puzzle,s.values].every(a=>Array.isArray(a)&&a.length===81&&a.every(v=>Number.isInteger(v)&&v>=0&&v<=9))||s.puzzle.some((v,i)=>v&&(v!==s.solution[i]||v!==s.values[i])))return;
  ({puzzle,solution,values}=s); level.value=activeLevel=s.level;
  if(Number.isInteger(s.mistakes)&&s.mistakes>=0&&s.mistakes<=3) mistakes=s.mistakes;
  else values=values.map((v,i)=>v===solution[i]?v:0);
  elapsedMs=Number.isFinite(s.elapsedMs)&&s.elapsedMs>=0?s.elapsedMs:0;
  selected=Math.max(0,puzzle.indexOf(0));
 }catch{}
}
function announce(message='',kind=''){status.textContent=message;status.dataset.kind=kind}
function renderHome(){
 $('level-detail').textContent=levelNotes[level.value]||levelNotes.easy;
 const continuation=$('continue');continuation.hidden=!canContinue();
 if(canContinue()) continuation.textContent='Jatka peliä · '+levelNames[activeLevel];
}
function renderBoard(){
 const activeValue=values[selected],state=gameState();
 cells.forEach((c,i)=>{
  const v=values[i], bad=!!v&&v!==solution[i];
  c.textContent=v||''; c.tabIndex=i===selected?0:-1;
  c.setAttribute('aria-selected',String(i===selected));
  c.setAttribute('aria-label','Rivi '+(Math.floor(i/9)+1)+', sarake '+(i%9+1)+': '+(v||'tyhjä')+(puzzle[i]?', annettu':bad?', väärin':''));
  c.classList.toggle('given',!!puzzle[i]);c.classList.toggle('peer',peers[selected].includes(i));
  c.classList.toggle('current',i===selected);c.classList.toggle('same',activeValue>0&&v===activeValue);c.classList.toggle('bad',bad);
 });
 keys.forEach((key,i)=>{key.hidden=finishedDigit(i+1);key.disabled=state!=='active'});
 $('mistakes').textContent='Virheet '+mistakes+' / 3';
 $('erase').disabled=state!=='active';
 $('active-level').textContent=levelNames[activeLevel];
}
function showHome(){
 pauseClock();save();screen='home';game.hidden=true;home.hidden=false;$('confirm').hidden=true;renderHome();$('new').focus();
}
function showGame(){
 screen='game';home.hidden=true;game.hidden=false;$('confirm').hidden=true;renderBoard();resumeClock();
 const state=gameState();announce(state==='won'?'Ratkaistu!':state==='lost'?'Kolme virhettä. Peli päättyi.':'',state==='lost'?'bad':'');
}
function start(){
 pauseClock();activeLevel=level.value;({puzzle,solution}=generate(activeLevel));
 values=[...puzzle];mistakes=0;elapsedMs=0;selected=Math.max(0,puzzle.indexOf(0));
 showGame();save();
}
function focus(i,keyboard=false){selected=i;renderBoard();if(keyboard)cells[i].focus()}
function input(n){
 if(screen!=='game'||gameState()!=='active')return;
 if(puzzle[selected]){announce('Annettua numeroa ei voi muuttaa.');return}
 if(values[selected]===n)return;
 if(n&&finishedDigit(n)){announce('Tämä numero on jo kokonaan täytetty.');return}
 values[selected]=n;
 const wrong=n!==0&&n!==solution[selected];
 if(wrong)mistakes++;
 const state=gameState();
 if(state!=='active')pauseClock();
 renderBoard();save();
 if(state==='lost')announce('Kolme virhettä. Peli päättyi.','bad');
 else if(state==='won')announce('Ratkaistu! Hienosti tehty.');
 else if(wrong)announce('Väärä numero. '+(3-mistakes===1?'Yksi virhe jäljellä.':'Kaksi virhettä jäljellä.'),'bad');
 else announce();
}
for(let r=0;r<9;r++){const line=document.createElement('div');line.className='row';line.setAttribute('role','row');board.append(line);
 for(let c=0;c<9;c++){const i=r*9+c,b=document.createElement('button');b.type='button';b.className='cell';b.setAttribute('role','gridcell');b.addEventListener('click',()=>focus(i));cells.push(b);line.append(b)}}
for(let n=1;n<10;n++){const b=document.createElement('button');b.type='button';b.textContent=n;b.style.gridColumn=String(n);b.onclick=()=>input(n);keys.push(b);pad.append(b)}
board.addEventListener('keydown',e=>{const dirs={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]};if(dirs[e.key]){e.preventDefault();const [dr,dc]=dirs[e.key],r=Math.floor(selected/9)+dr,c=selected%9+dc;if(r>=0&&r<9&&c>=0&&c<9)focus(r*9+c,true)}else if(/^[1-9]$/.test(e.key)){e.preventDefault();input(Number(e.key))}else if(['Backspace','Delete','0'].includes(e.key)){e.preventDefault();input(0)}});
$('new').onclick=()=>{if(canContinue()){$('confirm').hidden=false;$('confirm-new').focus()}else start()};
$('continue').onclick=()=>{if(canContinue())showGame()};
$('confirm-new').onclick=start;
$('cancel-new').onclick=()=>{$('confirm').hidden=true;$('new').focus()};
$('home-button').onclick=showHome;
$('erase').onclick=()=>input(0);
level.addEventListener('change',renderHome);
document.addEventListener('visibilitychange',()=>{if(document.hidden){pauseClock();save()}else resumeClock()});
window.addEventListener('pagehide',()=>{pauseClock();save()});
window.addEventListener('pageshow',resumeClock);
setInterval(renderClock,250);
load();renderHome();
