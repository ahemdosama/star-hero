import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allItems, buildChoices, allowed, mulberry32, promptText, _test } from '../js/content.js';
import { newState, recordAnswer, pickNext, choiceCount, report, load, save } from '../js/progress.js';

const rng = mulberry32(42);
const ITEMS = allItems();

test('item counts', () => {
  assert.equal(ITEMS.length, 100 + 26 + 26 + 28);
});

test('arabic: family, sound-alikes, dot look-alikes, prompt', () => {
  assert.ok(!allowed('ar:ت', 'ar:ط'));
  assert.ok(!allowed('ar:س', 'ar:ص'));
  assert.ok(allowed('ar:ب', 'ar:ت'));
  assert.equal(promptText('ar:ب'), 'أين حرف الباء؟');
  let bt = 0;
  for (let i = 0; i < 200; i++) {
    const set = buildChoices('ar:ب', 7, rng);
    assert.ok(set.every(id => id.startsWith('ar:')));
    if (set.includes('ar:ت') && set.includes('ar:ث')) bt++;
  }
  assert.ok(bt > 150, `ب with ت and ث: ${bt}/200`);
});

test('old saved settings get arabic mode on', () => {
  const mem = { getItem: () => JSON.stringify({ items: {}, settings: { modes: { numbers: true, upper: false, lower: true } } }) };
  const s = load(mem);
  assert.equal(s.settings.modes.arabic, true);
  assert.equal(s.settings.modes.upper, false);
});

test('10k choice sets: valid, unique, target present, no sound-alikes', () => {
  for (let i = 0; i < 10000; i++) {
    const target = ITEMS[Math.floor(rng() * ITEMS.length)];
    const count = 6 + (i % 4);
    const set = buildChoices(target, count, rng);
    assert.equal(set.length, count, `count for ${target}`);
    assert.equal(new Set(set).size, count, `unique for ${target}`);
    assert.equal(set.filter(x => x === target).length, 1);
    const family = target.startsWith('num') ? 'num' : 'let';
    for (const c of set) {
      if (c === target) continue;
      assert.equal(c.startsWith('num') ? 'num' : 'let', family);
      assert.ok(!_test.soundAlike(target, c), `${target} vs ${c} sound alike`);
      assert.ok(!_test.identicalLook(target, c), `${target} vs ${c} identical`);
    }
  }
});

test('sound-alike rules', () => {
  assert.ok(!allowed('lo:b', 'lo:p'));
  assert.ok(!allowed('lo:d', 'lo:t'));
  assert.ok(allowed('lo:b', 'lo:d'));
  assert.ok(allowed('lo:b', 'up:B'));
  assert.ok(!allowed('num:13', 'num:30'));
  assert.ok(!allowed('num:90', 'num:19'));
  assert.ok(allowed('num:69', 'num:96'));
});

test('look-alikes appear (hard mode)', () => {
  let bd = 0, rev = 0;
  for (let i = 0; i < 200; i++) {
    if (buildChoices('lo:b', 8, rng).includes('lo:d')) bd++;
    if (buildChoices('num:69', 8, rng).includes('num:96')) rev++;
  }
  assert.ok(bd > 100, `b/d together ${bd}/200`);
  assert.ok(rev > 100, `69/96 together ${rev}/200`);
});

test('prompts', () => {
  assert.equal(promptText('up:B'), 'Find capital bee.');
  assert.equal(promptText('lo:w'), 'Find small double you.');
  assert.equal(promptText('num:69'), 'Find the number 69.');
});

test('adaptive picker favors weak items', () => {
  const s = newState();
  for (const id of ITEMS) recordAnswer(s, id, [id], 1); // all seen once, correct
  recordAnswer(s, 'lo:b', ['lo:d', 'lo:b'], 2);
  recordAnswer(s, 'num:69', ['num:96', 'num:69'], 3);
  let hits = 0;
  const r = mulberry32(7);
  for (let i = 0; i < 1000; i++) {
    const id = pickNext(s, ITEMS, r);
    if (id === 'lo:b' || id === 'num:69') hits++;
  }
  assert.ok(hits > 400, `weak picked ${hits}/1000`);
  assert.ok(!['lo:b'].includes(pickNext(s, ['lo:b', 'up:A'], r, ['lo:b'])));
});

test('box and choice count', () => {
  const s = newState();
  assert.equal(choiceCount(s, 'up:A'), 6);
  for (let i = 0; i < 6; i++) recordAnswer(s, 'up:A', ['up:A']);
  assert.equal(s.items['up:A'].box, 4);
  assert.equal(choiceCount(s, 'up:A'), 9);
  recordAnswer(s, 'up:A', ['up:M', 'up:A']);
  assert.equal(s.items['up:A'].box, 0);
  assert.equal(choiceCount(s, 'up:A'), 6);
});

test('report + confusions', () => {
  const s = newState();
  recordAnswer(s, 'lo:b', ['lo:d', 'lo:b']);
  recordAnswer(s, 'lo:b', ['lo:d', 'lo:q', 'lo:b']);
  const r = report(s);
  assert.deepEqual(r.confusions[0], { target: 'lo:b', picked: 'lo:d', n: 2 });
  assert.equal(r.weak[0].id, 'lo:b');
  assert.deepEqual(r.totals, { correct: 0, wrong: 2 });
});

test('save/load roundtrip', () => {
  const mem = { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; } };
  const s = newState();
  s.settings.childName = 'Test';
  recordAnswer(s, 'num:5', ['num:5']);
  save(s, mem);
  const t = load(mem);
  assert.equal(t.settings.childName, 'Test');
  assert.equal(t.items['num:5'].correct, 1);
  assert.equal(t.settings.rate, 0.8);
  assert.equal(load({ getItem() { return '{bad'; } }).version, 1);
});
