import { generate, isSolved, findConflicts, peers, LEVELS } from './game.js';
const $=id=>document.getElementById(id);
const theme=$('theme'), systemDark=matchMedia('(prefers-color-scheme: dark)');
let themeChoice;
try { themeChoice=localStorage.getItem('sudoku-theme'); } catch {}
function renderTheme(){
 const dark=themeChoice==='dark'||(themeChoice!=='light'&&systemDark.matches);
 document.documentElement.dataset.theme=dark?'dark':'light';
 document.querySelector('meta[name=theme-color]').content=dark?'#13221f':'#fffdf9';
 theme.setAttribute('aria-pressed',String(dark));
}
theme.onclick=()=>{themeChoice=theme.getAttribute('aria-pressed')==='true'?'light':'dark';try{localStorage.setItem('sudoku-theme',themeChoice)}catch{}renderTheme()};
systemDark.addEventListener('change',renderTheme);renderTheme();
const board=$('board'), pad=$('pad'), level=$('level'), status=$('status'), timer=$('timer');
const cells=[], key='sudoku-fi-v1';let puzzle,solution,values,selected=0,marked=new Set(),activeLevel;
let elapsedMs=0,runningSince=null;
function announce(s=''){status.textContent=s}
function elapsed(){return elapsedMs+(runningSince===null?0:Math.max(0,performance.now()-runningSince))}
function renderClock(){
 const seconds=Math.floor(elapsed()/1000), hours=Math.floor(seconds/3600);
 const parts=[Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0'));
 timer.textContent=(hours?hours+':':'')+parts.join(':');
}
function pauseClock(){elapsedMs=elapsed();runningSince=null;renderClock()}
function resumeClock(){if(runningSince===null&&!document.hidden&&!isSolved(values))runningSince=performance.now();renderClock()}
function save(){try{localStorage.setItem(key,JSON.stringify({puzzle,solution,values,level:activeLevel,elapsedMs:Math.floor(elapsed())}))}catch{}}
function load(){try{const s=JSON.parse(localStorage.getItem(key));if(!s||!(s.level in LEVELS)||!isSolved(s.solution)||![s.puzzle,s.values].every(a=>Array.isArray(a)&&a.length===81&&a.every(v=>Number.isInteger(v)&&v>=0&&v<=9))||s.puzzle.some((v,i)=>v&&(v!==s.solution[i]||v!==s.values[i])))return false;
 ({puzzle,solution,values}=s);level.value=activeLevel=s.level;elapsedMs=Number.isFinite(s.elapsedMs)&&s.elapsedMs>=0?s.elapsedMs:0;selected=Math.max(0,puzzle.indexOf(0));return true;}catch{return false}}
function render(){
 const activeValue=values[selected];
 cells.forEach((c,i)=>{const v=values[i]; c.textContent=v||'';c.tabIndex=i===selected?0:-1; c.setAttribute('aria-selected',String(i===selected));c.setAttribute('aria-label',`Rivi ${Math.floor(i/9)+1}, sarake ${i%9+1}: ${v||'tyhjä'}${puzzle[i]?', annettu':''}`);c.classList.toggle('given',!!puzzle[i]);c.classList.toggle('peer',peers[selected].includes(i));c.classList.toggle('current',i===selected);c.classList.toggle('same',activeValue>0&&v===activeValue);c.classList.toggle('bad',marked.has(i))});
}
function focus(i,keyboard=false){selected=i;render();if(keyboard)cells[i].focus()}
function input(n){
 if(puzzle[selected]){announce('Annettua numeroa ei voi muuttaa.');return}
 if(isSolved(values))return;
 values[selected]=n;marked.clear();const done=isSolved(values);if(done)pauseClock();render();save();announce(done?'Ratkaistu! Hienosti tehty.':'')
}
function start(){activeLevel=level.value;({puzzle,solution}=generate(activeLevel));values=[...puzzle];elapsedMs=0;runningSince=null;resumeClock();selected=Math.max(0,puzzle.indexOf(0));marked.clear();render();save();announce('Uusi peli aloitettu.')}
for(let r=0;r<9;r++){const line=document.createElement('div');line.className='row';line.setAttribute('role','row');board.append(line);for(let c=0;c<9;c++){const i=r*9+c,b=document.createElement('button');b.type='button';b.className='cell';b.setAttribute('role','gridcell');b.addEventListener('click',()=>focus(i));cells.push(b);line.append(b)}}
for(let n=1;n<10;n++){const b=document.createElement('button');b.type='button';b.textContent=n;b.onclick=()=>input(n);pad.append(b)}
board.addEventListener('keydown',e=>{const dirs={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]};if(dirs[e.key]){e.preventDefault();const [dr,dc]=dirs[e.key],r=Math.floor(selected/9)+dr,c=selected%9+dc;if(r>=0&&r<9&&c>=0&&c<9)focus(r*9+c,true)}else if(/^[1-9]$/.test(e.key)){e.preventDefault();input(Number(e.key))}else if(['Backspace','Delete','0'].includes(e.key)){e.preventDefault();input(0)}});
$('new').onclick=start;
$('erase').onclick=()=>input(0);
$('hint').onclick=()=>{if(isSolved(values)){announce('Pulma on jo ratkaistu.');return}if(puzzle[selected]||values[selected]===solution[selected]){const i=values.findIndex((v,i)=>v!==solution[i]);if(i>=0)focus(i)}input(solution[selected]);if(!isSolved(values))announce('Yksi ruutu täytetty.');};
$('check').onclick=()=>{if(isSolved(values)){announce('Ratkaistu! Hienosti tehty.');return}const conflicts=findConflicts(values);marked=new Set(conflicts);render();announce(conflicts.length?'Korostetuissa ruuduissa on toistuvia numeroita.':values.includes(0)?'Ei toistuvia numeroita. Pulma on vielä kesken.':'Tarkista numerot.')};
level.addEventListener('change',()=>announce('Valittu vaikeus otetaan käyttöön, kun painat Uusi peli.'));
if(load()){render();resumeClock();if(isSolved(values))announce('Ratkaistu! Hienosti tehty.')}else start();
document.addEventListener('visibilitychange',()=>{if(document.hidden){pauseClock();save()}else resumeClock()});
window.addEventListener('pagehide',()=>{pauseClock();save()});
window.addEventListener('pageshow',resumeClock);
setInterval(renderClock,250);
