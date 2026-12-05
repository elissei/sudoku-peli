import test from 'node:test';
import assert from 'node:assert/strict';
import {generate} from './game.js';

const names=('theme home game board pad level status timer level-detail continue confirm mistakes erase active-level new confirm-new cancel-new home-button '+
  'stats stats-button stats-back stats-title week-range week-completed week-completed-delta week-solved week-solved-delta week-note level-rows year-title year-solved year-days year-favorite year-rows milestone milestone-text').split(' ');
class Element {
  constructor(){this.children=[];this.attributes=new Map();this.dataset={};this.style={};this.textContent='';
    this.classes=new Set();this.classList={toggle:(name,on)=>on?this.classes.add(name):this.classes.delete(name)};
    this.events=new Map();}
  append(child){this.children.push(child)}
  setAttribute(key,value){this.attributes.set(key,value)}
  getAttribute(key){return this.attributes.get(key)}
  addEventListener(name,fn){this.events.set(name,fn)}
  focus(){document.activeElement=this}
}
const stored=new Map();
const NOW=new Date(2026,11,2,12).getTime();// Wednesday noon, local time
Date.now=()=>NOW;
let instance=0;
// Each mount is a page load: a fresh DOM and app module over the same localStorage.
async function mount(){
  const ids=new Map(names.map(id=>[id,new Element()]));
  ids.get('level').value='easy';ids.get('game').hidden=true;ids.get('stats').hidden=true;
  const meta=new Element();
  globalThis.document={hidden:false,documentElement:new Element(),getElementById:id=>ids.get(id),querySelector:()=>meta,createElement:()=>new Element(),addEventListener(){}};
  globalThis.window={addEventListener(){}};
  Object.defineProperty(globalThis,'performance',{value:{now:()=>5000},configurable:true});
  globalThis.setInterval=()=>{};
  globalThis.localStorage={getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v)};
  globalThis.matchMedia=()=>({matches:false,addEventListener(){}});
  await import('./app.js?load='+(++instance));
  const $=id=>ids.get(id);
  const cells=$('board').children.flatMap(line=>line.children), pad=$('pad').children;
  const row=(body,level)=>$(body).children.find(r=>r.children[0].textContent===level).children.map(c=>c.textContent);
  return {$,cells,pad,row};
}
const history=()=>JSON.parse(stored.get('sudoku-fi-history-v1'));
const {solution}=generate('easy');
const blank=solution.indexOf(5);
function saveOneLeft(level,gameId){
  const preset=[...solution];preset[blank]=0;
  stored.set('sudoku-fi-v1',JSON.stringify({puzzle:preset,solution,values:preset,level,elapsedMs:75000,mistakes:0,gameId,endedAt:null}));
}
const t=(...p)=>new Date(...p).getTime();

test('Tilastot screen: navigation, week comparison, recording, reload dedupe and milestone',async()=>{
  stored.set('sudoku-fi-history-v1',JSON.stringify({version:1,since:t(2026,9,1),games:[
    {id:'a',level:'easy',result:'won',finishedAt:t(2026,10,24,10),elapsedMs:200000,mistakes:0},
    {id:'b',level:'easy',result:'won',finishedAt:t(2026,10,30,9),elapsedMs:90000,mistakes:1},
    {id:'c',level:'extreme',result:'won',finishedAt:t(2026,2,1),elapsedMs:900000,mistakes:1},
    {id:'d',level:'hard',result:'lost',finishedAt:t(2025,5,1),elapsedMs:5,mistakes:3},
  ]}));
  saveOneLeft('easy','g-easy');
  let {$,pad,row}=await mount();
  assert.equal(history().games.length,4,'an active game is not recorded');
  assert.equal($('continue').hidden,false);

  $('stats-button').onclick();
  assert.equal($('stats').hidden,false);assert.equal($('home').hidden,true);assert.equal($('game').hidden,true);
  assert.equal(document.activeElement,$('stats-title'));
  assert.equal($('week-range').textContent,'Maanantaista 30.11.2026 tähän hetkeen');
  assert.equal($('week-completed').textContent,'1');assert.equal($('week-solved').textContent,'1');
  assert.equal($('week-completed-delta').textContent,'Viime viikolla samaan aikaan 1, muutos ±0');
  assert.equal($('week-note').hidden,true);
  assert.deepEqual(row('level-rows','Helppo'),['Helppo','01:30','02:25']);
  assert.deepEqual(row('level-rows','Vaikea'),['Vaikea','Ei vielä','Ei vielä']);
  assert.deepEqual(row('level-rows','Äärimmäinen'),['Äärimmäinen','15:00','15:00']);
  assert.equal($('year-title').textContent,'Vuosi 2026');
  assert.equal($('year-solved').textContent,'3');assert.equal($('year-days').textContent,'3');assert.equal($('year-favorite').textContent,'Helppo');
  assert.deepEqual(row('year-rows','Helppo'),['Helppo','01:30']);
  assert.match($('milestone-text').textContent,/Ei vielä saavutettu/);assert.equal($('milestone').classes.has('achieved'),false);

  $('stats-back').onclick();
  assert.equal($('stats').hidden,true);assert.equal($('home').hidden,false);assert.equal(document.activeElement,$('stats-button'));
  assert.equal($('continue').hidden,false,'continue still offered after Tilastot');

  $('continue').onclick();pad[4].onclick();
  assert.match($('status').textContent,/Aika 01:15/);
  const won=history().games.find(g=>g.id==='g-easy');
  assert.deepEqual(won,{id:'g-easy',level:'easy',result:'won',finishedAt:NOW,elapsedMs:75000,mistakes:0});
  assert.equal(JSON.parse(stored.get('sudoku-fi-v1')).endedAt,NOW);
  $('home-button').onclick();$('stats-button').onclick();
  assert.equal($('week-completed').textContent,'2');assert.equal($('week-completed-delta').textContent,'Viime viikolla samaan aikaan 1, muutos +1');
  assert.deepEqual(row('level-rows','Helppo'),['Helppo','01:15','01:30']);

  // Reloading a finished game does not count it again.
  ({$}=await mount());
  assert.equal(history().games.length,5);assert.equal($('continue').hidden,true);
  // If the history write was lost, the finished save restores it exactly once.
  const h=history();h.games=h.games.filter(g=>g.id!=='g-easy');stored.set('sudoku-fi-history-v1',JSON.stringify(h));
  await mount();await mount();
  assert.equal(history().games.filter(g=>g.id==='g-easy').length,1);

  // Abandoning an active game for a new one records nothing.
  saveOneLeft('medium','g-abandon');
  ({$}=await mount());
  $('new').onclick();$('confirm-new').onclick();
  assert.equal(history().games.some(g=>g.id==='g-abandon'),false);
  assert.notEqual(JSON.parse(stored.get('sudoku-fi-v1')).gameId,'g-abandon');

  // An error-free extreme win unlocks the milestone.
  saveOneLeft('extreme','g-extreme');
  ({$,pad}=await mount());
  $('continue').onclick();pad[4].onclick();$('home-button').onclick();$('stats-button').onclick();
  assert.equal($('milestone').classes.has('achieved'),true);
  assert.equal($('milestone-text').textContent,'Saavutettu 2.12.2026.');
});

test('Tilastot without a full previous week shows no comparison',async()=>{
  stored.clear();
  const {$}=await mount();
  assert.equal(history().since,NOW,'tracking starts on first load');
  $('stats-button').onclick();
  assert.equal($('week-completed').textContent,'0');
  assert.equal($('week-completed-delta').textContent,'');assert.equal($('week-note').hidden,false);
  assert.equal($('year-favorite').textContent,'Ei vielä');
});
