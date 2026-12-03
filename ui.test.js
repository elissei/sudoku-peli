import test from 'node:test';
import assert from 'node:assert/strict';

test('UI creates the board and remembers the selected theme', async () => {
  class Element {
    constructor() {this.children=[]; this.attributes=new Map(); this.dataset={}; this.classList={toggle(){}};}
    append(child){this.children.push(child);}
    setAttribute(key,value){this.attributes.set(key,value);}
    getAttribute(key){return this.attributes.get(key);}
    addEventListener(){}
    focus(){}
  }
  const ids=new Map(['board','pad','level','status','theme','new','erase','hint','check'].map(id=>[id,new Element()]));
  const html=new Element(), meta=new Element(), stored=new Map();
  ids.get('level').value='easy';
  const media={matches:false,addEventListener(_, callback){this.changed=callback;}};
  globalThis.document={documentElement:html,getElementById:id=>ids.get(id),querySelector:()=>meta,createElement:()=>new Element()};
  globalThis.localStorage={getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v)};
  globalThis.matchMedia=()=>media;
  await import('./app.js?first');
  assert.equal(ids.get('board').children.length,9);
  assert(ids.get('board').children.every(r=>r.children.length===9));
  assert.equal(ids.get('pad').children.length,9);
  assert.equal(html.dataset.theme,'light');
  media.matches=true; media.changed();
  assert.equal(html.dataset.theme,'dark');
  ids.get('theme').onclick();
  assert.equal(ids.get('theme').getAttribute('aria-pressed'),'false');
  assert.equal(stored.get('sudoku-theme'),'light');
  ids.get('board').children=[]; ids.get('pad').children=[];
  await import('./app.js?reload');
  assert.equal(html.dataset.theme,'light');
  ids.get('theme').onclick();
  assert.equal(html.dataset.theme,'dark');
  assert.equal(stored.get('sudoku-theme'),'dark');
});
