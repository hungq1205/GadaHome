import assert from 'node:assert/strict';
import { test } from 'node:test';
import { homePin } from '../src/search/pin-html.js';

test('SEA-05 Names cannot become markup: a name from a post cannot become part of the map page', () => {
  const html = homePin({ id: '1"><script>', name: '"><img src=x onerror=alert(1)>\' &', match: 'street' }, '<i></i>');
  assert.doesNotMatch(html, /<script|<img/);
  assert.match(html, /aria-label="Xem &#34;&#62;&#60;img src=x onerror=alert\(1\)&#62;&#39; &#38; trên bản đồ"/);
});
