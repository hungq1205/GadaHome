import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countPin, homePin } from '../src/search/pin-html.js';

test('SEA-05 Names cannot become markup: a name from a post cannot become part of the map page', () => {
  const html = homePin({ id: '1"><script>', name: '"><img src=x onerror=alert(1)>\' &', match: 'street' }, '<i></i>');
  assert.doesNotMatch(html, /<script|<img/);
  assert.match(html, /aria-label="Xem &#34;&#62;&#60;img src=x onerror=alert\(1\)&#62;&#39; &#38; trên bản đồ"/);
});

// Only what countPin touches: the pin's classes, its number and its button.
const fakePin = () => {
  const on = new Set(), count = { textContent: '' }, button = { label: '', setAttribute(_, v) { this.label = v; } };
  return { on, count, button, classList: { toggle: (name, yes) => (yes ? on.add(name) : on.delete(name)) }, querySelector: s => (s === '.pp' ? button : count) };
};

test('SEA-32 Grouped pins show their number: three homes show 3, and one home gets its icon back', () => {
  const mk = fakePin();
  countPin(mk, 3, 'Nhà mẫu');
  assert.deepEqual([...mk.on], ['many']);
  assert.equal(mk.count.textContent, 3);
  assert.equal(mk.button.label, '3 chỗ ở tại đây');
  countPin(mk, 1, 'Nhà mẫu');
  assert.deepEqual([...mk.on], []);
  assert.equal(mk.count.textContent, '');
  assert.equal(mk.button.label, 'Xem Nhà mẫu trên bản đồ');
});
