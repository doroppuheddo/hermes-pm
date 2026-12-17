import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../../App';

test('workspace opens the existing console with VIBED selected below Inbox', () => {
  const html = renderToStaticMarkup(createElement(App));
  const nav = html.match(/<nav\b[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? '';
  assert.deepEqual([...nav.matchAll(/<button\b[^>]*>[\s\S]*?<span>([^<]+)<\/span><\/button>/g)].map(m => m[1]),
    ['Chats', 'Agents', 'Connections', 'Hermes Market', 'Library', 'Routines', 'Inbox', 'VIBED', 'Notifications', 'Sign in', 'Settings']);
  const current = [...nav.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)].filter(m => m[1].includes('aria-current="page"'));
  assert.equal(current.length, 1);
  assert.match(current[0][2], /<span>VIBED<\/span>/);
  assert.match(html, /<canvas\b/);
});
