import test from 'node:test';
import assert from 'node:assert/strict';
import {generate} from './game.js';

test('views, saved progress, timer, matched digits, completed keys and three strikes', async () => {
  class Element {
    constructor(){this.children=[];this.attributes=new Map();this.dataset={};this.style={};
      this.classes=new Set();this.classList={toggle:(name,on)=>on?this.classes.add(name):this.classes.delete(name)};
      this.events=new Map();}
    append(child){this.children.push(child)}
    setAttribute(key,value){this.attributes.set(key,value)}
    getAttribute(key){return this.attributes.get(key)}
    addEventListener(name,fn){this.events.set(name,fn)}
    focus(){}
  }
  const names=('theme home game board pad level status timer level-detail continue confirm mistakes erase active-level new confirm-new cancel-new home-button '+
    'stats stats-button stats-back stats-title week-range week-completed week-completed-delta week-solved week-solved-delta week-note level-rows year-title year-solved year-days year-favorite year-rows milestone milestone-text').split(' ');
  const ids=new Map(names.map(id=>[id,new Element()]));
  const html=new Element(), meta=new Element(), stored=new Map();
  ids.get('level').value='easy'; ids.get('game').hidden=true;
  const media={matches:false,addEventListener(_,callback){this.changed=callback}};
  const {solution}=generate('easy');
  const lastEight=solution.indexOf(8), other=solution.indexOf(4);
  const preset=[...solution];
  preset[lastEight]=preset[other]=0;
  for(const n of [1,2,3])preset[solution.indexOf(n)]=0;
  stored.set('sudoku-fi-v1',JSON.stringify({puzzle:preset,solution,values:preset,level:'easy',elapsedMs:61000,mistakes:0}));
  let clock=5000,tick;
  const documentEvents=new Map();
  globalThis.document={hidden:false,documentElement:html,getElementById:id=>ids.get(id),querySelector:()=>meta,createElement:()=>new Element(),addEventListener:(name,fn)=>documentEvents.set(name,fn)};
  globalThis.window={addEventListener(){}};
  Object.defineProperty(globalThis,'performance',{value:{now:()=>clock},configurable:true});
  globalThis.setInterval=fn=>{tick=fn};
  globalThis.localStorage={getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v)};
  globalThis.matchMedia=()=>media;
  await import('./app.js');
  assert.equal(ids.get('continue').hidden,false);
  assert.equal(ids.get('game').hidden,true);
  ids.get('new').onclick();assert.equal(ids.get('confirm').hidden,false);
  ids.get('cancel-new').onclick();assert.equal(ids.get('confirm').hidden,true);
  ids.get('continue').onclick();assert.equal(ids.get('home').hidden,true);assert.equal(ids.get('game').hidden,false);
  assert.equal(ids.get('timer').textContent,'01:01');
  assert.equal(ids.get('board').children.length,9);
  const cells=ids.get('board').children.flatMap(line=>line.children);
  const pad=ids.get('pad').children;assert.equal(cells.length,81);assert.equal(pad.length,9);
  const existentEight=cells.find(c=>c.textContent===8);
  existentEight.events.get('click')();
  assert(cells.every(c=>c.classes.has('same')===(c.textContent===8)));
  cells[lastEight].events.get('click')();pad[7].onclick();
  assert.equal(cells[lastEight].textContent,8);assert.equal(pad[7].hidden,true);
  ids.get('erase').onclick();assert.equal(pad[7].hidden,false);pad[7].onclick();
  clock+=1000;tick();assert.equal(ids.get('timer').textContent,'01:02');
  document.hidden=true;documentEvents.get('visibilitychange')();
  clock+=60000;tick();assert.equal(ids.get('timer').textContent,'01:02');
  document.hidden=false;documentEvents.get('visibilitychange')();
  cells[other].events.get('click')();
  for(let n=1;n<=3;n++) boardKey(String(n));
  function boardKey(key){ids.get('board').events.get('keydown')({key,preventDefault(){}})}
  assert(cells[other].classes.has('bad'));assert.match(ids.get('status').textContent,/Peli päättyi/);
  assert(pad.every(k=>k.disabled));assert.equal(JSON.parse(stored.get('sudoku-fi-v1')).mistakes,3);
  const history=JSON.parse(stored.get('sudoku-fi-history-v1'));
  assert.equal(history.games.length,1);assert.equal(history.games[0].result,'lost');assert.equal(history.games[0].id,JSON.parse(stored.get('sudoku-fi-v1')).gameId);
  clock+=1000;tick();assert.equal(ids.get('timer').textContent,'01:02');
  ids.get('home-button').onclick();assert.equal(ids.get('continue').hidden,true);
  media.matches=true;media.changed();assert.equal(html.dataset.theme,'dark');
  ids.get('theme').onclick();assert.equal(stored.get('sudoku-theme'),'light');
  ids.get('level').value='extreme';ids.get('new').onclick();
  assert.equal(ids.get('active-level').textContent,'Äärimmäinen');assert.equal(ids.get('timer').textContent,'00:00');
});
