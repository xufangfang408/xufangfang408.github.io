const assert = require('node:assert/strict');
const test = require('node:test');
const { snapshot, startOfPeriod } = require('./sync-visitor-stats.cjs');
const { locationsFor } = require('../assets/js/visitor-statistics.js');
const { countries: centers } = require('../assets/maps/visitor-country-centers.json');

test('six calendar months use UTC and clamp short months across leap years', () => {
  for (const [end, start] of [
    ['2026-12-29T07:41:02Z', '2026-06-29'],
    ['2026-08-31T23:59:59Z', '2026-02-28'],
    ['2024-08-31T00:00:00Z', '2024-02-29'],
    ['2026-03-31T00:00:00Z', '2025-09-30'],
    ['2026-01-01T00:15:00+08:00', '2025-06-30']
  ]) {
    assert.equal(startOfPeriod(new Date(end)).toISOString(), start + 'T00:00:00.000Z');
  }
});

test('every page of the snapshot covers the same period, including the current hour', async () => {
  const now = new Date('2026-12-29T07:41:02.123Z');
  const requests = [];
  const data = await snapshot('https://example.goatcounter.com', 'test-token', now, async (url, options) => {
    requests.push({ url, options });
    const offset = Number(url.searchParams.get('offset'));
    const rows = (stats, more = false) => Response.json({ stats, more });
    switch (url.pathname.split('/stats/')[1]) {
      case 'total': return Response.json({ total_utc: 10 });
      case 'locations': return offset
        ? rows([{ id: 'JP', count: 5 }, { id: 'ZZ', count: 1 }])
        : rows([{ id: 'CN', count: 4 }], true);
      case 'locations/CN': return offset
        ? rows([{ name: '(unknown)', count: 2 }])
        : rows([{ name: '上海市', count: 2 }], true);
      case 'locations/JP': return rows(null);
      case 'toprefs': return rows([{ name: 'example.com/private', ref_scheme: 'h', count: 1 }]);
      default: return new Response(null, { status: 400 });
    }
  });
  assert.equal(data.months, 6);
  assert.equal(data.start, '2026-06-29T00:00:00.000Z');
  assert.equal(data.updatedAt, now.toISOString());
  assert.equal(requests.length, 7);
  for (const { url, options } of requests) {
    assert.equal(url.searchParams.get('start'), data.start);
    assert.equal(url.searchParams.get('end'), data.updatedAt);
    assert.equal(options.headers.Authorization, 'Bearer test-token');
    assert.equal(options.redirect, 'error');
  }
  assert.equal(data.total, 10);
  assert.deepEqual(data.countries, [['JP', 5], ['CN', 4]]);
  assert.deepEqual(data.regions, [{ country: 'CN', name: '上海市', count: 2, coordinates: [121.409, 31.091] }]);
  assert.deepEqual(data.sources, [['example.com', 1]]);
  assert.doesNotMatch(JSON.stringify(data), /test-token|private/);
  const { places, markers } = locationsFor(data, centers);
  assert.deepEqual(places.map(p => p.count), [5, 2, 2]);
  assert.deepEqual(markers.find(p => !p.name && p.country === 'CN').coordinates, centers.CN);
  assert.equal(markers.reduce((sum, p) => sum + p.count, 0), 9);
});

test('country-only visits in legacy data are shown once, independent of the site total', () => {
  const { places, markers } = locationsFor({
    days: 30, total: 27,
    countries: [['JP', 12], ['TW', 7], ['CN', 4], ['HK', 3], ['SG', 1], ['US', 1]],
    regions: [
      { country: 'CN', name: 'Shanghai', count: 2, coordinates: [121.409, 31.091] },
      { country: 'US', name: 'New York', count: 1, coordinates: [-75.324, 43.199] }
    ]
  }, centers);
  assert.equal(places.length, 7);
  assert.equal(markers.length, 7);
  assert.equal(markers.reduce((sum, p) => sum + p.count, 0), 28);
  assert.equal(markers.filter(p => p.country === 'US').length, 1);
  assert.equal(markers.filter(p => p.country === 'CN').length, 2);
});

test('unmatched regions keep their names and share one approximate point per country', () => {
  const data = {
    countries: [['GB', 6]],
    regions: [{ country: 'GB', name: 'Unmatched', count: 4 }]
  };
  const { places, markers } = locationsFor(data, centers);
  assert.equal(places[0].name, 'Unmatched');
  assert.equal(places[1].count, 2);
  assert.deepEqual(markers, [{ country: 'GB', count: 6, coordinates: centers.GB }]);
  assert.deepEqual(locationsFor(data, {}), { places, markers: [] });
  assert.deepEqual(locationsFor({ countries: [], regions: [] }, centers), { places: [], markers: [] });
});

test('failed authentication cannot replace the previous snapshot with an empty map', async () => {
  await assert.rejects(snapshot('https://example.goatcounter.com', 'invalid', new Date(),
    async () => new Response(null, { status: 401 })), /HTTP 401/);
});
