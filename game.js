export const LEVELS = {easy:42, medium:35, hard:28};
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
export function generate(level='easy',rng=Math.random){
 const target=LEVELS[level]??LEVELS.easy;
 const order=()=>shuffle([0,1,2],rng).flatMap(g=>shuffle([0,1,2],rng).map(i=>g*3+i));
 const a=order(),b=order(), d=shuffle(digits,rng), transpose=rng()<.5;
 const solution=ids.map(i=>{const r=(transpose?b:a)[row(i)],c=(transpose?a:b)[col(i)];return d[(r*3+Math.floor(r/3)+c)%9]});
 const puzzle=[...solution];let left=81;
 for(const i of shuffle(ids,rng)){if(left<=target)break;const v=puzzle[i];puzzle[i]=0;if(countSolutions(puzzle)!==1)puzzle[i]=v;else left--}
 return {puzzle,solution};
}