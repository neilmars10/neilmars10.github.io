import test from 'node:test';
import assert from 'node:assert/strict';
import '../timeline.js';

const {createRange,visibleExperiences}=globalThis.PortfolioTimeline;
const range=createRange({now:new Date(2026,11,7,12)});

test('the calendar spans every month from December 2006 through the current month',()=>{
  assert.equal(range.monthAt(0),'2006-12');
  assert.equal(range.max,240);
  assert.equal(range.monthAt(range.max),'2026-12');
  assert.equal(range.labelAt(range.max),'Today');
  assert.equal(range.fullLabelAt(range.max),'Today, December 7, 2026');
});

test('December 2025 has November and January as its immediate neighbors',()=>{
  const index=range.indexOf('2025-12');
  assert.equal(range.labelAt(index-1),'Nov 2025');
  assert.equal(range.labelAt(index),'Dec 2025');
  assert.equal(range.labelAt(index+1),'Jan 2026');
});

test('the timeline advances automatically into later months and years',()=>{
  const later=createRange({now:new Date(2027,0,2,12)});
  assert.equal(later.max,range.max+1);
  assert.equal(later.monthAt(later.max),'2027-01');
  assert.equal(later.labelAt(later.max-1),'Dec 2026');
});

test('the wheel endpoints clamp instead of wrapping into future months',()=>{
  assert.equal(range.monthAt(-10),'2006-12');
  assert.equal(range.monthAt(9999),'2026-12');
  assert.equal(range.indexOf('2000-01'),0);
  assert.equal(range.indexOf('2030-01'),range.max);
  assert.throws(()=>range.indexOf('2025-13'),/YYYY-MM/);
});

test('skills appear in their recorded month and undated records appear only at Today',()=>{
  const experiences=[{id:'old',date:'2024-05'},{id:'balloon',date:'2025-12'},{id:'later',date:'2026-01'},{id:'undated',date:''},{id:'future',date:'2027-01'}];
  const ids=index=>visibleExperiences(experiences,index,range).map(e=>e.id);
  assert.deepEqual(ids(0),[]);
  assert.deepEqual(ids(range.indexOf('2025-11')),['old']);
  assert.deepEqual(ids(range.indexOf('2025-12')),['old','balloon']);
  assert.deepEqual(ids(range.indexOf('2026-01')),['old','balloon','later']);
  assert.deepEqual(ids(range.max),['old','balloon','later','undated']);
});
