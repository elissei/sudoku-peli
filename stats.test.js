import test from 'node:test';
import assert from 'node:assert/strict';
import {HISTORY_KEY, readHistory, ensureHistory, recordGame, weekWindows, median, buildStats, formatDuration, formatDelta} from './stats.js';
// DST cases need a zone with transitions; Node applies a runtime TZ change on its next Date use.
process.env.TZ='Europe/Helsinki';
const helsinki=new Date(2026,0,15).getTimezoneOffset()===-120&&new Date(2026,6,15).getTimezoneOffset()===-180;
const at=(...p)=>new Date(...p).getTime(), H=36e5, D=24*H;
const memory=(initial={})=>{const m=new Map(Object.entries(initial));return {m,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
let n=0;
const game=(finishedAt,extra={})=>({id:'g'+(++n),level:'easy',result:'won',finishedAt,elapsedMs:100000,mistakes:0,...extra});

test('history starts once, records finished games and dedupes by id',()=>{
  const s=memory();
  assert.equal(readHistory(s).fresh,true);
  const h=ensureHistory(s,1000);assert.equal(h.since,1000);
  ensureHistory(s,5000);assert.equal(readHistory(s).since,1000,'tracking start is not moved');
  const g=game(2000);
  assert.equal(recordGame(s,g,2000),true);
  assert.equal(recordGame(s,{...g,elapsedMs:1},3000),false);
  const stored=JSON.parse(s.m.get(HISTORY_KEY));
  assert.equal(stored.version,1);assert.equal(stored.games.length,1);assert.equal(stored.games[0].elapsedMs,100000);
  assert.equal(recordGame(s,{...game(2500),result:'abandoned'},3000),false);
  assert.equal(recordGame(s,{...game(2500),level:'nope'},3000),false);
  assert.equal(recordGame(s,{...game(2500),mistakes:4},3000),false);
  assert.equal(readHistory(s).games.length,1);
  // A record lost before the first ensure still sets a sane start.
  const late=memory();assert.equal(recordGame(late,game(800),900),true);assert.equal(readHistory(late).since,800);
});

test('unknown, corrupt or unreadable history is never overwritten',()=>{
  for(const raw of ['{"version":2,"since":1,"games":[]}','not json','{"version":1,"games":[]}']){
    const s=memory({[HISTORY_KEY]:raw});
    assert.equal(readHistory(s).writable,false);
    assert.equal(recordGame(s,game(10),10),false);ensureHistory(s,10);
    assert.equal(s.m.get(HISTORY_KEY),raw);
  }
  const broken={getItem(){throw new Error('denied')},setItem(){throw new Error('denied')}};
  assert.deepEqual(readHistory(broken).games,[]);assert.equal(recordGame(broken,game(10),10),false);
  const full={getItem:()=>null,setItem(){throw new Error('quota')}};
  assert.equal(recordGame(full,game(10),10),false);
  const mixed=memory({[HISTORY_KEY]:JSON.stringify({version:1,since:0,games:[game(5),{id:'x'},game(6,{id:'dup'}),game(7,{id:'dup'})]})});
  assert.equal(readHistory(mixed).games.length,2,'invalid and duplicate entries are ignored');
});

test('week starts on Monday and compares with the same local time last week',()=>{
  const w=weekWindows(at(2026,11,2,14,30));// Wednesday
  assert.equal(w.thisStart,at(2026,10,30));assert.equal(w.lastStart,at(2026,10,23));assert.equal(w.lastEnd,at(2026,10,25,14,30));
  const sunday=weekWindows(at(2026,11,6,23,59,59,999));
  assert.equal(sunday.thisStart,at(2026,10,30));
  const monday=weekWindows(at(2026,10,30));
  assert.equal(monday.thisStart,at(2026,10,30));assert.equal(monday.lastStart,at(2026,10,23));assert.equal(monday.lastEnd,at(2026,10,23));
});

test('week windows cross the year boundary',()=>{
  const w=weekWindows(at(2027,0,2,15,30));// Saturday
  assert.equal(w.thisStart,at(2026,11,28));assert.equal(w.lastStart,at(2026,11,21));assert.equal(w.lastEnd,at(2026,11,26,15,30));
  const early=weekWindows(at(2027,0,1,9));// Friday 1 January
  assert.equal(early.thisStart,at(2026,11,28));assert.equal(early.lastEnd,at(2026,11,25,9));
});

test('week windows keep wall-clock time across DST changes',{skip:helsinki?false:'Europe/Helsinki time zone is not available in this Node build'},()=>{
  // Spring forward on Sunday 29 March 2026: the week 23–29 March is an hour short.
  const spring=weekWindows(at(2026,2,30,10));
  assert.equal(spring.thisStart-spring.lastStart,7*D-H);
  assert.equal(spring.lastEnd,at(2026,2,23,10));assert.equal(spring.thisEnd-spring.lastEnd,7*D-H);
  const afterSpring=weekWindows(at(2026,3,1,12));
  assert.equal(afterSpring.lastEnd,at(2026,2,25,12));assert.equal(afterSpring.thisEnd-afterSpring.lastEnd,7*D-H);
  // 03:30 did not exist on 29 March; the comparison point moves to the first valid time after the gap.
  assert.equal(weekWindows(at(2026,3,5,3,30)).lastEnd,at(2026,2,29,4,30));
  // Fall back on Sunday 25 October 2026: that week is an hour long.
  const fall=weekWindows(at(2026,9,28,12));
  assert.equal(fall.lastEnd,at(2026,9,21,12));assert.equal(fall.thisEnd-fall.lastEnd,7*D+H);
  assert.equal(new Date(fall.lastEnd).getHours(),12);
  const fallMonday=weekWindows(at(2026,9,26,0,30));
  assert.equal(fallMonday.thisStart-fallMonday.lastStart,7*D+H);
});

test('week totals, deltas and missing baseline',()=>{
  const now=at(2026,11,2,12);// Wednesday
  const games=[
    game(at(2026,10,23,0,0)),                           // last Monday 00:00, counts
    game(at(2026,10,25,11,59),{result:'lost'}),         // last week before the same time
    game(at(2026,10,25,12,1)),                          // after the equivalent time: excluded
    game(at(2026,10,22,23,59)),                         // Sunday before last week
    game(at(2026,10,30,0,0)),game(at(2026,11,1,8),{result:'lost'}),game(at(2026,11,2,11,59)),
  ];
  const full=buildStats({since:at(2026,9,1),games},now).week;
  assert.deepEqual([full.completed,full.solved],[3,2]);
  assert.equal(full.baseline,true);assert.deepEqual(full.previous,{completed:2,solved:1});
  assert.equal(buildStats({since:at(2026,10,23),games},now).week.baseline,true,'tracking from last Monday midnight is a full baseline');
  const partial=buildStats({since:at(2026,10,23,0,0,1),games},now).week;
  assert.equal(partial.baseline,false);assert.equal(partial.previous,null);assert.equal(partial.completed,3);
  assert.equal(buildStats({since:null,games:[]},now).week.baseline,false);
});

test('per-level best and median of the last ten wins ignore losses',()=>{
  assert.equal(median([]),null);assert.equal(median([5]),5);assert.equal(median([3,1,2]),2);assert.equal(median([4,1,3,2]),3);assert.equal(median([1,2]),2);
  const games=[];
  for(let i=1;i<=12;i++)games.push(game(at(2026,5,i),{level:'hard',elapsedMs:i*1000}));
  games.push(game(at(2026,5,20),{level:'hard',result:'lost',elapsedMs:1}));
  games.push(game(at(2026,5,21),{level:'medium',elapsedMs:7000}),game(at(2026,5,22),{level:'medium',elapsedMs:4000}));
  const levels=Object.fromEntries(buildStats({since:0,games},at(2026,5,30)).levels.map(l=>[l.level,l]));
  assert.equal(levels.hard.best,1000);
  assert.equal(levels.hard.median,7500,'wins 3–12 have median 7.5 s');
  assert.equal(levels.hard.wins,12);
  assert.equal(levels.medium.median,5500);
  assert.deepEqual([levels.easy.best,levels.easy.median],[null,null]);
});

test('calendar year: solved, active days, favorite and best per level',()=>{
  const now=at(2026,11,4,12);
  const games=[
    game(at(2025,11,31,23,59),{level:'expert',elapsedMs:10}),               // previous year
    game(at(2026,0,1,0,0),{level:'hard',elapsedMs:300000}),
    game(at(2026,0,1,22),{level:'hard',result:'lost'}),                     // same day
    game(at(2026,4,3),{level:'easy',elapsedMs:90000}),
    game(at(2026,4,4),{level:'easy',result:'lost',elapsedMs:5}),
  ];
  const y=buildStats({since:0,games},now).year;
  assert.equal(y.year,2026);assert.equal(y.solved,2);assert.equal(y.activeDays,3);
  assert.equal(y.favorite,'easy','ties go to the most recently played level');
  assert.deepEqual(y.best,{easy:90000,medium:null,hard:300000,expert:null,extreme:null});
  assert.equal(buildStats({since:0,games},at(2027,0,1,0,0,1)).year.solved,0);
  assert.equal(buildStats({since:0,games:[]},now).year.favorite,null);
});

test('milestone needs an extreme win without mistakes',()=>{
  const near=[game(1000,{level:'extreme',mistakes:1}),game(2000,{level:'extreme',result:'lost',mistakes:0}),game(3000,{level:'expert'})];
  assert.equal(buildStats({since:0,games:near},5000).milestone,null);
  const done=[...near,game(at(2026,2,7),{level:'extreme'}),game(at(2026,4,7),{level:'extreme'})];
  assert.deepEqual(buildStats({since:0,games:done},at(2026,5,1)).milestone,{finishedAt:at(2026,2,7)});
});

test('formatting',()=>{
  assert.equal(formatDuration(61999),'01:01');assert.equal(formatDuration(3723000),'1:02:03');
  assert.equal(formatDelta(2),'+2');assert.equal(formatDelta(-1),'−1');assert.equal(formatDelta(0),'±0');
});
