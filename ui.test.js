import test from 'node:test';
import assert from 'node:assert/strict';

test('UI highlights equal digits, preserves active play time and remembers the theme', async () => {
  class Element {
    constructor() {this.children=[]; this.attributes=new Map(); this.dataset={}; this.classes=new Set();this.classList={toggle:(name,on)=>on?this.classes.add(name):this.classes.delete(name)};this.events=new Map();}
    append(child){this.children.push(child);}
    setAttribute(key,value){this.attributes.set(key,value);}
    getAttribute(key){return this.attributes.get(key);}
    addEventListener(name,fn){this.events.set(name,fn)}
    focus(){}
  }
  const ids=new Map(['board','pad','level','status','theme','new','erase','hint','check','timer'].map(id=>[id,new Element()]));
  const html=new Element(), meta=new Element(), stored=new Map();
  ids.get('level').value='easy';
  const media={matches:false,addEventListener(_, callback){this.changed=callback;}};
  let clock=5000, tick;
  const documentEvents=new Map();
  globalThis.document={hidden:false,documentElement:html,getElementById:id=>ids.get(id),querySelector:()=>meta,createElement:()=>new Element(),addEventListener:(name,fn)=>documentEvents.set(name,fn)};
  globalThis.window={addEventListener(){}};
  Object.defineProperty(globalThis,'performance',{value:{now:()=>clock},configurable:true});
  globalThis.setInterval=fn=>{tick=fn};
  globalThis.localStorage={getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v)};
  globalThis.matchMedia=()=>media;
  await import('./app.js?first');
  assert.equal(ids.get('board').children.length,9);
  assert(ids.get('board').children.every(r=>r.children.length===9));
  assert.equal(ids.get('pad').children.length,9);
  const cells=ids.get('board').children.flatMap(line=>line.children);
  const number=cells.find(c=>c.textContent!=='');
  number.events.get('click')();
  assert(cells.every(c=>c.classes.has('same')===(c.textContent===number.textContent)));
  cells.find(c=>c.textContent==='').events.get('click')();
  assert(cells.every(c=>!c.classes.has('same')));
  assert.equal(ids.get('timer').textContent,'00:00');
  clock+=61000;tick();assert.equal(ids.get('timer').textContent,'01:01');
  document.hidden=true;documentEvents.get('visibilitychange')();
  clock+=60000;tick();assert.equal(ids.get('timer').textContent,'01:01');
  document.hidden=false;documentEvents.get('visibilitychange')();
  clock+=1000;tick();assert.equal(ids.get('timer').textContent,'01:02');
  document.hidden=true;documentEvents.get('visibilitychange')();document.hidden=false;
  assert.equal(html.dataset.theme,'light');
  media.matches=true; media.changed();
  assert.equal(html.dataset.theme,'dark');
  ids.get('theme').onclick();
  assert.equal(ids.get('theme').getAttribute('aria-pressed'),'false');
  assert.equal(stored.get('sudoku-theme'),'light');
  ids.get('board').children=[]; ids.get('pad').children=[];
  await import('./app.js?reload');
  assert.equal(ids.get('timer').textContent,'01:02');
  ids.get('new').onclick();assert.equal(ids.get('timer').textContent,'00:00');
  assert.equal(html.dataset.theme,'light');
  ids.get('theme').onclick();
  assert.equal(html.dataset.theme,'dark');
  assert.equal(stored.get('sudoku-theme'),'dark');
});
