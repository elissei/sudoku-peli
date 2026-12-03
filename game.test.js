import test from 'node:test';
import assert from 'node:assert/strict';
import {generate, LEVELS, ratePuzzle, countSolutions,isSolved,findConflicts,peers} from './game.js';
function rng(seed){return()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)}
for(const level of Object.keys(LEVELS))test(level+' generates valid uniquely solvable grids with the requested logical difficulty',()=>{
 const layouts=new Set();
 for(let seed=1;seed<=30;seed++){
  const {puzzle,solution}=generate(level,rng(seed));
  assert.equal(puzzle.length,81);
  assert(isSolved(solution));
  assert.equal(countSolutions(puzzle),1);
  assert(puzzle.every((x,i)=>!x||x===solution[i]));
  assert.equal(ratePuzzle(puzzle),level);
  layouts.add(puzzle.join(''));
 }
 assert(layouts.size>1);
});
test('unknown level falls back to easy',()=>assert.equal(ratePuzzle(generate('unknown',rng(44)).puzzle),'easy'));
test('conflicts, incomplete grid and invalid values',()=>{const {solution}=generate('easy',rng(42));const a=[...solution];a[0]=a[1];assert.deepEqual(findConflicts(a).slice(0,2),[0,1]);assert.equal(countSolutions(a),0);assert.equal(ratePuzzle(a),null);assert(!isSolved(a));a[0]=0;assert(!isSolved(a));a[0]=11;assert.equal(countSolutions(a),0);assert.equal(peers[0].length,20);assert.equal(countSolutions(Array(81).fill(0)),2)});

test('expert can have more clues than hard, and still requires stronger logic',()=>{
 const hard=[...'000090005200080070680100000308000719064000000100000000000038007407000006000050100'].map(Number);
 const expert=[...'060000000020510000005000900107006000009000400048020100000902007500084029000100006'].map(Number);
 assert(expert.filter(Boolean).length>hard.filter(Boolean).length);
 assert.equal(countSolutions(hard),1);
 assert.equal(countSolutions(expert),1);
 assert.equal(ratePuzzle(hard),'hard');
 assert.equal(ratePuzzle(expert),'expert');
});
test('all levels hold with a constant random source',()=>{
 for(const level of Object.keys(LEVELS)){
  const {puzzle,solution}=generate(level,()=>0.5);
  assert.equal(ratePuzzle(puzzle),level);
  assert.equal(countSolutions(puzzle),1);
  assert(isSolved(solution));
  assert(puzzle.every((x,i)=>!x||x===solution[i]));
 }
});

test('one removed clue can take a unique puzzle from expert to extreme',()=>{
 const expert=[...'060000000020510000005000900107006000009000400048020100000902007500084029000100006'].map(Number);
 const extreme=[...'060000000020510000005000900107006000009000400048020100000902007000084029000100006'].map(Number);
 assert.equal(expert.filter((v,i)=>v!==extreme[i]).length,1);
 assert.equal(countSolutions(expert),1);
 assert.equal(countSolutions(extreme),1);
 assert.equal(ratePuzzle(expert),'expert');
 assert.equal(ratePuzzle(extreme),'extreme');
});
