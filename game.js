export const LEVELS = {easy:42, medium:35, hard:28, expert:25, extreme:24};
const ids = [...Array(81).keys()];
const row = i => Math.floor(i/9), col = i => i%9, box = i => Math.floor(row(i)/3)*3 + Math.floor(col(i)/3);
export const peers = ids.map(i => ids.filter(j => i!==j && (row(i)===row(j)||col(i)===col(j)||box(i)===box(j))));
const digits = [1,2,3,4,5,6,7,8,9];
function shuffle(a,rng){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
export function findConflicts(a){return ids.filter(i => a[i] && peers[i].some(j=>a[i]===a[j]))}
export function isSolved(a){return a.length===81 && a.every(x=>Number.isInteger(x)&&x>=1&&x<=9) && !findConflicts(a).length}
export function countSolutions(input, limit=2){
 if(input.length!==81||input.some(n=>!Number.isInteger(n)||n<0||n>9)||findConflicts(input).length)return 0;
 const a=[...input], masks=[new Uint16Array(9),new Uint16Array(9),new Uint16Array(9)];let n=0;
 const add=(i,b)=>{masks[0][row(i)]^=b;masks[1][col(i)]^=b;masks[2][box(i)]^=b};
 a.forEach((v,i)=>{if(v)add(i,1<<v)});
 const bits=x=>{let n=0;while(x){x&=x-1;n++}return n};
 function visit(){
  let best=-1, options=0,min=10;
  for(let i=0;i<81;i++)if(!a[i]){const m=1022&~(masks[0][row(i)]|masks[1][col(i)]|masks[2][box(i)]); const k=bits(m); if(!k)return; if(k<min){best=i;options=m;min=k;if(k===1)break}}
  if(best===-1){n++;return}
  while(options&&n<limit){const bit=options&(-options);options^=bit; a[best]=Math.log2(bit);add(best,bit);visit();add(best,bit);a[best]=0}
 }
 visit();return n;
}
const units = [row,col,box].flatMap(fn=>digits.map(n=>ids.filter(i=>fn(i)===n-1)));
// Locked candidates: box -> line (pointing), or line -> box (claiming).
function eliminateLocked(opts){
 for(let u=0;u<units.length;u++){
  const inBox=u>=18;
  for(const n of digits){
   const b=1<<n, places=units[u].filter(i=>opts[i]&b);
   if(places.length<2)continue;
   const targets=inBox?[row(places[0]),9+col(places[0])]:[18+box(places[0])];
   for(const v of targets){
    if(places.every(i=>units[v].includes(i))){
     let changed=false;
     for(const i of units[v])if(!places.includes(i) && (opts[i]&b)){
      opts[i]&=~b;changed=true;
     }
     if(changed)return true;
    }
   }
  }
 }
 return false;
}
function eliminatePairs(opts){
 for(const unit of units){
  for(const i of unit){
   const pair=opts[i], rest=pair&(pair-1);
   if(!rest || (rest&(rest-1)))continue;
   const pairCells=unit.filter(j=>opts[j]===pair);
   if(pairCells.length!==2)continue;
   let changed=false;
   for(const j of unit)if(!pairCells.includes(j)&&(opts[j]&pair)){
    opts[j]&=~pair;changed=true;
   }
   if(changed)return true;
  }
 }
 return false;
}
// An X-Wing locks one digit into a two-by-two rectangle of rows/columns.
function eliminateXWing(opts){
 for(const [cover,cross] of [[row,col],[col,row]]){
  const lines=cover===row?units.slice(0,9):units.slice(9,18);
  for(const n of digits){
   const b=1<<n;
   const places=lines.map(u=>u.filter(i=>opts[i]&b).map(cross));
   for(let a=0;a<8;a++){
    if(places[a].length!==2)continue;
    for(let d=a+1;d<9;d++){
     if(places[d].length!==2||places[a][0]!==places[d][0]||places[a][1]!==places[d][1])continue;
     let changed=false;
     for(const i of ids)if(cover(i)!==a&&cover(i)!==d&&places[a].includes(cross(i))&&(opts[i]&b)){
      opts[i]&=~b;changed=true;
     }
     if(changed)return true;
    }
   }
  }
 }
 return false;
}
function hasTwo(b){
 const rest=b&(b-1);
 return rest!==0&&!(rest&(rest-1));
}
// An XY-Wing's pivot must choose one of two digits; either way a wing uses
// the third digit. A cell seeing both wings therefore cannot use that digit.
function eliminateXYWing(opts){
 for(const i of ids){
  const pivot=opts[i];
  if(!hasTwo(pivot))continue;
  const wings=peers[i].filter(j=>hasTwo(opts[j])&&(opts[j]&pivot)&&opts[j]!==pivot);
  for(let a=0;a<wings.length-1;a++){
   const j=wings[a], x=opts[j]&pivot, z=opts[j]&~pivot;
   for(let d=a+1;d<wings.length;d++){
    const k=wings[d];
    if((opts[k]&pivot)===x||(opts[k]&~pivot)!==z)continue;
    let changed=false;
    for(const l of peers[j])if(l!==i&&peers[k].includes(l)&&(opts[l]&z)){
     opts[l]&=~z;changed=true;
    }
    if(changed)return true;
   }
  }
 }
 return false;
}

// Score by the strongest technique needed. Extreme means all supported techniques stall.
export function ratePuzzle(puzzle){
 if(puzzle.length!==81||puzzle.some(v=>!Number.isInteger(v)||v<0||v>9)||findConflicts(puzzle).length)return null;
 const a=[...puzzle];
 const opts=ids.map(i=>a[i]?0:1022 & ~peers[i].reduce((mask,j)=>mask|(a[j]?1<<a[j]:0),0));
 let grade='easy';
 function place(i,b){
  a[i]=Math.log2(b);
  opts[i]=0;
  for(const j of peers[i])opts[j]&=~b;
 }
 while(a.includes(0)){
  if(ids.some(i=>!a[i]&&!opts[i]))return null;
  const single=ids.find(i=>opts[i]&&!(opts[i]&(opts[i]-1)));
  if(single!==undefined){place(single,opts[single]);continue}
  let hidden;
  for(const u of units){
   for(const n of digits){
    const b=1<<n, places=u.filter(i=>opts[i]&b);
    if(places.length===1){hidden=[places[0],b];break}
   }
   if(hidden)break
  }
  if(hidden){place(...hidden);if(grade==='easy')grade='medium';continue}
  if(eliminateLocked(opts)||eliminatePairs(opts)){if(grade!=='expert')grade='hard';continue}
  if(eliminateXWing(opts)||eliminateXYWing(opts)){grade='expert';continue}
  return 'extreme';
 }
 return grade;
}

function transform(puzzle,solution,rng){
 const order=()=>shuffle([0,1,2],rng).flatMap(g=>shuffle([0,1,2],rng).map(i=>g*3+i));
 const a=order(),b=order(), d=[0,...shuffle(digits,rng)], transpose=rng()<.5;
 const map=ids.map(i=>transpose?b[col(i)]*9+a[row(i)]:a[row(i)]*9+b[col(i)]);
 return {puzzle:map.map(i=>d[puzzle[i]]),solution:map.map(i=>d[solution[i]])};
}
const base=ids.map(i=>(row(i)*3+Math.floor(row(i)/3)+col(i))%9+1);
function attempt(level,rng){
 const {solution}=transform(base,base,rng);
 const puzzle=[...solution];let left=81;
 for(const i of shuffle(ids,rng)){
  const v=puzzle[i];puzzle[i]=0;
  if(countSolutions(puzzle)!==1){puzzle[i]=v;continue}
  left--;
  if(left<=LEVELS[level] && ratePuzzle(puzzle)===level)return {puzzle,solution};
 }
 return null;
}
export function generate(level='easy',rng=Math.random){
 if(!Object.hasOwn(LEVELS,level))level='easy';
 for(let i=0;i<5;i++){
  const result=attempt(level,rng);
  if(result)return result;
 }
 return fallback(level,rng);
}
const fallbackSolution='864293751923517684715468932157846293239751468648329175486932517571684329392175846';
const fallbackPuzzles={
 easy:'064000700920510080715008902107006090039000460048020100480902007571084029000100846',
 medium:'060000000920510000005008900107006000009000400048020100000902007571084029000100006',
 hard:'000090005200080070680100000308000719064000000100000000000038007407000006000050100',
 expert:'060000000020510000005000900107006000009000400048020100000902007500084029000100006',
 extreme:'060000000020510000005000900107006000009000400048020100000902007000084029000100006'
};
// Bound the retry loop without silently returning a puzzle of the wrong tier.
function fallback(level,rng){
 const solution=level==='hard'?'741392865293586471685147923328465719564971238179823654912638547457219386836754192':fallbackSolution;
 return transform([...fallbackPuzzles[level]].map(Number),[...solution].map(Number),rng);
}
