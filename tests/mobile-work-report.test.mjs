import test from 'node:test';
import assert from 'node:assert/strict';
import {currentPersianMonthRange,formatWorkMinutes,reportMetrics} from '../mobile/work-report.mjs';

test('month range begins at first Persian date and ends today',()=>{
  const range=currentPersianMonthRange(new Date('2026-12-30T12:00:00Z'));
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(range.from));
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(range.to));
  assert.ok(range.from<=range.to);
  assert.ok((Date.parse(range.to)-Date.parse(range.from))/86400000<=30);
  assert.match(range.label,/^1[34]\d\d\/\d\d$/);
});
test('work duration is Persian and never silently negative',()=>{
  assert.equal(formatWorkMinutes(125),'۲ ساعت و ۵ دقیقه');
  assert.equal(formatWorkMinutes(0),'۰ ساعت و ۰ دقیقه');
  assert.equal(formatWorkMinutes(-1),'—');
  assert.equal(formatWorkMinutes(null),'—');
  assert.equal(formatWorkMinutes('abc'),'—');
});
test('work metric list is stable and has unique identifiers',()=>{
  const keys=reportMetrics.map(([key])=>key);
  assert.equal(new Set(keys).size,keys.length);
  assert.ok(keys.includes('shortage'));
  assert.ok(keys.includes('total_overtime'));
});
