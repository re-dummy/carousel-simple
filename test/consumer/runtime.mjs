// Run from a fresh consumer directory so package self-resolution cannot hide missing files.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { Carousel } from '@re-dummy/carousel-simple';

const markup = renderToString(createElement(Carousel, { loop: false }, 'First', 'Second'));
assert.match(markup, /aria-roledescription="carousel"/);
assert.match(markup, /First/);
assert.match(markup, /Second/);
for (const file of ['styles.css', 'tailwind.css']) {
  const url = import.meta.resolve('@re-dummy/carousel-simple/' + file);
  assert.ok(readFileSync(new URL(url)).length > 0);
}
