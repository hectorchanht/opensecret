// The two inline scripts of index.html (language toggle, analytics), run in a stub browser.
// Run: node --test "tests/*.test.mjs"   (no dependencies, no network: beacon and fetch are fakes)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const toggleSrc = scripts.find((s) => s.includes('langToggle'));
const analyticsSrc = scripts.find((s) => s.includes('window.DA'));

function browser({ store = {}, dnt = null, beacon = true, storageThrows = false, width = 1200 } = {}) {
  const listeners = {};
  const on = (type, fn) => (listeners[type] ??= []).push(fn);
  const sent = [], fetched = [], timers = [];
  const guard = (fn) => (...a) => { if (storageThrows) throw new Error('SecurityError'); return fn(...a); };
  class FakeBlob { constructor(parts) { this.text = parts.join(''); } }
  const location = { pathname: '/', href: 'https://opensecret.dawnstudio.app/', host: 'opensecret.dawnstudio.app' };
  const document = { documentElement: { lang: 'en' }, visibilityState: 'visible', addEventListener: on };
  const ctx = {
    document, location, URL, Blob: FakeBlob,
    innerWidth: width, crypto: globalThis.crypto,
    navigator: { doNotTrack: dnt, ...(beacon !== null && { sendBeacon: (url, b) => { if (beacon) sent.push({ url, ...JSON.parse(b.text) }); return beacon; } }) },
    localStorage: {
      getItem: guard((k) => store[k] ?? null),
      setItem: guard((k, v) => { store[k] = v; }),
      removeItem: guard((k) => { delete store[k]; }),
    },
    fetch: async (url, o) => { fetched.push({ url, ...JSON.parse(o.body) }); },
    setInterval: (fn) => timers.push(fn), clearInterval: () => {},
    addEventListener: on,
  };
  ctx.window = ctx;
  vm.runInNewContext(analyticsSrc, ctx);
  const events = () => sent.flatMap((s) => s.batch);
  return { DA: ctx.DA, store, sent, fetched, timers, document, events,
    names: () => events().map((e) => e.event),
    queued: () => Array.from(ctx.DA._state.queue, (e) => e.event), // copied: vm arrays fail deepEqual
    fire: (type, ev = {}) => (listeners[type] ?? []).forEach((fn) => fn(ev)) };
}

function click(b, { cta, href } = {}) {
  const parent = { getAttribute: (n) => (n === 'data-cta' ? cta ?? null : null), parentNode: b.document };
  b.fire('click', { target: { getAttribute: () => null, parentNode: parent, closest: () => (href ? { href } : null) } });
}

test('page has both inline scripts and the language button', () => {
  assert.ok(toggleSrc && analyticsSrc);
  assert.match(html, /<button[^>]*id="langToggle"/);
});

test('language button swaps en and zh, and swaps back', () => {
  const start = html.match(/<body[^>]*class="([^"]*)"/)?.[1].split(/\s+/) ?? [];
  const classes = new Set(start);
  let onClick;
  vm.runInNewContext(toggleSrc, { document: {
    getElementById: (id) => (id === 'langToggle' ? { addEventListener: (_, fn) => { onClick = fn; } } : null),
    body: { classList: { toggle: (c) => (classes.has(c) ? classes.delete(c) : classes.add(c)) } },
  } });
  const langs = () => ['en', 'zh'].filter((c) => classes.has(c));
  const first = langs();
  assert.equal(first.length, 1, 'exactly one language at load');
  onClick();
  assert.equal(langs().length, 1);
  assert.notDeepEqual(langs(), first);
  onClick();
  assert.deepEqual(langs(), first);
});

test('first visit: session_start and pageview are sent on the timer', () => {
  const b = browser();
  assert.deepEqual(b.queued(), ['session_start', 'pageview']);
  b.timers[0]();
  assert.deepEqual(b.names(), ['session_start', 'pageview']);
  assert.match(b.sent[0].url, /^https:\/\/us\.i\.posthog\.com\/batch\/$/);
  const { properties: p, distinct_id } = b.events()[1];
  assert.equal(distinct_id, b.store['dawn-anon-id']);
  assert.equal(p.game, 'opensecret');
  assert.equal(p.product_type, 'site');
  assert.equal(p.is_returning, false);
  assert.equal(p.page, '/');
});

test('return visit keeps the id and counts whole days', () => {
  const b = browser({ store: { 'dawn-anon-id': 'known', 'dawn-last-visit': String(Date.now() - 3.5 * 86400000) } });
  b.DA.flush();
  const back = b.events().find((e) => e.event === 'return_visit');
  assert.equal(back.distinct_id, 'known');
  assert.equal(back.properties.days_since_last, 3);
  assert.equal(back.properties.is_returning, true);
});

test('opt-out flag and Do Not Track collect and store nothing', () => {
  for (const o of [{ store: { 'dawn-analytics-off': '1' } }, { dnt: '1' }]) {
    const b = browser(o);
    click(b, { cta: 'x', href: 'https://example.com/' });
    b.DA.flush();
    b.fire('pagehide');
    assert.deepEqual([...b.sent, ...b.fetched, ...b.queued()], []);
    assert.equal(b.store['dawn-anon-id'], undefined);
  }
});

test('setOptOut(true) sends one last event, forgets the id and stops', () => {
  const b = browser();
  b.DA.setOptOut(true);
  assert.equal(b.names().at(-1), 'analytics_optout');
  assert.equal(b.store['dawn-analytics-off'], '1');
  assert.equal(b.store['dawn-anon-id'], undefined);
  const n = b.events().length;
  b.DA.track('late');
  b.DA.flush();
  assert.equal(b.events().length, n);
  b.DA.setOptOut(false);
  assert.equal(b.store['dawn-analytics-off'], undefined);
});

test('blocked storage does not break the page', () => {
  const b = browser({ storageThrows: true });
  assert.deepEqual(b.queued(), ['session_start', 'pageview']);
});

test('a refused or missing beacon falls back to fetch', () => {
  for (const beacon of [false, null]) {
    const b = browser({ beacon });
    b.DA.flush();
    assert.equal(b.fetched.length, 1);
    assert.equal(b.fetched[0].batch.length, 2);
  }
});

test('the queue is sent at ten events', () => {
  const b = browser();
  for (let i = 0; i < 7; i++) b.DA.track('e');
  assert.equal(b.sent.length, 0);
  b.DA.track('e');
  assert.equal(b.events().length, 10);
  assert.equal(b.queued().length, 0);
});

test('clicks: data-cta on a parent, and outbound links by host only', () => {
  const b = browser();
  click(b, { cta: 'hero' });
  click(b, { href: 'https://dawnstudio.app/apps?secret=1' });
  click(b, { href: 'https://opensecret.dawnstudio.app/404' });
  b.DA.flush();
  const [cta, out, ...rest] = b.events().slice(2);
  assert.equal(cta.properties.cta_id, 'hero');
  assert.equal(out.event, 'outbound');
  assert.equal(out.properties.dest, 'dawnstudio.app');
  assert.equal(rest.length, 0);
});

test('platform follows the viewport width', () => {
  for (const [width, want] of [[320, 'mobile'], [640, 'mobile'], [641, 'tablet'], [1024, 'tablet'], [1025, 'desktop']]) {
    const b = browser({ width });
    assert.equal(b.DA._state.queue[0].properties.platform, want, String(width));
  }
});

test('hiding the tab sends the queue', () => {
  const b = browser();
  b.document.visibilityState = 'hidden';
  b.fire('visibilitychange');
  assert.deepEqual(b.names(), ['session_start', 'pageview']);
});

// KNOWN BUG, product code not changed here: endSession() sets state.enabled = false before flush(),
// and flush() returns early when not enabled. Remove `todo` once fixed in the shared analytics module.
test('leaving the page sends the queue and session_end',
  { todo: 'bug: endSession disables analytics before flush(), so nothing is sent' }, () => {
    const b = browser();
    b.fire('pagehide');
    assert.deepEqual(b.names(), ['session_start', 'pageview', 'session_end']);
  });
