import { LEVELS } from './game.js';
// One versioned record holds every finished game. `since` marks when tracking began on this device.
export const HISTORY_KEY='sudoku-fi-history-v1', HISTORY_VERSION=1;
const MEDIAN_WINDOW=10;

export function validGame(g){
 return !!g&&typeof g==='object'&&typeof g.id==='string'&&g.id.length>0&&g.id.length<=64&&Object.hasOwn(LEVELS,g.level)&&
  (g.result==='won'||g.result==='lost')&&Number.isFinite(g.finishedAt)&&Number.isInteger(g.elapsedMs)&&g.elapsedMs>=0&&
  Number.isInteger(g.mistakes)&&g.mistakes>=0&&g.mistakes<=3;
}
const clean=g=>({id:g.id,level:g.level,result:g.result,finishedAt:g.finishedAt,elapsedMs:g.elapsedMs,mistakes:g.mistakes});

// Unknown versions and unreadable data are left untouched: shown as empty, never overwritten.
export function readHistory(storage){
 let raw;
 try{raw=storage.getItem(HISTORY_KEY)}catch{return {writable:false,since:null,games:[]}}
 if(raw===null||raw===undefined)return {writable:true,fresh:true,since:null,games:[]};
 try{
  const h=JSON.parse(raw);
  if(h&&h.version===HISTORY_VERSION&&Number.isFinite(h.since)&&Array.isArray(h.games)){
   const seen=new Set(),games=[];
   for(const g of h.games)if(validGame(g)&&!seen.has(g.id)){seen.add(g.id);games.push(clean(g))}
   return {writable:true,since:h.since,games};
  }
 }catch{}
 return {writable:false,since:null,games:[]};
}
function writeHistory(storage,since,games){
 try{storage.setItem(HISTORY_KEY,JSON.stringify({version:HISTORY_VERSION,since,games}));return true}catch{return false}
}
export function ensureHistory(storage,now){
 const h=readHistory(storage);
 if(h.fresh&&writeHistory(storage,now,[]))return {writable:true,since:now,games:[]};
 return h;
}
// Idempotent: a game id is stored at most once, so reloads and other tabs cannot double count.
export function recordGame(storage,game,now){
 if(!validGame(game))return false;
 const h=readHistory(storage);
 if(!h.writable||h.games.some(g=>g.id===game.id))return false;
 return writeHistory(storage,h.fresh?Math.min(now,game.finishedAt):h.since,[...h.games,clean(game)]);
}

// Calendar math uses local wall-clock fields so DST changes and year ends line up.
export function weekWindows(now){
 const d=new Date(now),y=d.getFullYear(),m=d.getMonth(),day=d.getDate(),back=(d.getDay()+6)%7;
 return {
  thisStart:new Date(y,m,day-back).getTime(), thisEnd:now,
  lastStart:new Date(y,m,day-back-7).getTime(),
  lastEnd:new Date(y,m,day-7,d.getHours(),d.getMinutes(),d.getSeconds(),d.getMilliseconds()).getTime()
 };
}
export function median(list){
 if(!list.length)return null;
 const s=[...list].sort((a,b)=>a-b),mid=s.length>>1;
 return s.length%2?s[mid]:Math.round((s[mid-1]+s[mid])/2);
}
const newestFirst=(a,b)=>b.finishedAt-a.finishedAt||(a.id<b.id?1:-1);
const dayKey=t=>{const d=new Date(t);return d.getFullYear()+'-'+d.getMonth()+'-'+d.getDate()};
function bestByLevel(games){
 const best=Object.fromEntries(Object.keys(LEVELS).map(l=>[l,null]));
 for(const g of games)if(g.result==='won'&&(best[g.level]===null||g.elapsedMs<best[g.level]))best[g.level]=g.elapsedMs;
 return best;
}

export function buildStats({since,games},now){
 const w=weekWindows(now);
 const count=(start,end)=>{const span=games.filter(g=>g.finishedAt>=start&&g.finishedAt<=end);return {completed:span.length,solved:span.filter(g=>g.result==='won').length}};
 const current=count(w.thisStart,w.thisEnd);
 const baseline=Number.isFinite(since)&&since<=w.lastStart;
 const previous=baseline?count(w.lastStart,w.lastEnd):null;

 const wins=games.filter(g=>g.result==='won');
 const best=bestByLevel(games);
 const levels=Object.keys(LEVELS).map(level=>{
  const recent=wins.filter(g=>g.level===level).sort(newestFirst).slice(0,MEDIAN_WINDOW);
  return {level,best:best[level],median:median(recent.map(g=>g.elapsedMs)),wins:wins.filter(g=>g.level===level).length};
 });

 const year=new Date(now).getFullYear();
 const inYear=games.filter(g=>new Date(g.finishedAt).getFullYear()===year);
 const played=new Map();
 for(const g of inYear){const p=played.get(g.level)||{count:0,last:-Infinity};p.count++;p.last=Math.max(p.last,g.finishedAt);played.set(g.level,p)}
 let favorite=null;
 for(const [level,p] of played){const f=favorite&&played.get(favorite);if(!f||p.count>f.count||(p.count===f.count&&p.last>f.last))favorite=level}

 const flawless=wins.filter(g=>g.level==='extreme'&&g.mistakes===0).sort((a,b)=>a.finishedAt-b.finishedAt)[0];
 return {
  week:{start:w.thisStart,...current,baseline,previous},
  levels,
  year:{year,solved:inYear.filter(g=>g.result==='won').length,activeDays:new Set(inYear.map(g=>dayKey(g.finishedAt))).size,favorite,best:bestByLevel(inYear)},
  milestone:flawless?{finishedAt:flawless.finishedAt}:null
 };
}

export function formatDuration(ms){
 const seconds=Math.floor(ms/1000),hours=Math.floor(seconds/3600);
 const parts=[Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0'));
 return (hours?hours+':':'')+parts.join(':');
}
export const formatDate=t=>{const d=new Date(t);return d.getDate()+'.'+(d.getMonth()+1)+'.'+d.getFullYear()};
export const formatDelta=n=>n>0?'+'+n:n<0?'−'+-n:'±0';
