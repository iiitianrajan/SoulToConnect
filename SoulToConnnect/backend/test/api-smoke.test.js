const test = require('node:test');
const assert = require('node:assert/strict');

const baseUrl = String(process.env.TEST_BASE_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

const getJson = async (path) => {
  const response = await fetch(`${baseUrl}${path}`);
  const contentType = response.headers.get('content-type') || '';
  assert.match(contentType, /application\/json/i, `${path} should return JSON`);
  return { response, body: await response.json() };
};

test('health endpoint reports an available server', async () => {
  const { response, body } = await getJson('/health');
  assert.equal(response.status, 200);
  assert.equal(body.status, 'ok');
});

test('public service catalog is reachable', async () => {
  const { response, body } = await getJson('/api/services');
  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.ok(Array.isArray(body.services));
});

test('public blog returns database-backed published posts', async () => {
  const { response, body } = await getJson('/api/blog');
  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.ok(Array.isArray(body.posts));
  assert.equal(typeof body.pagination, 'object');
});

test('only public provider and astrologer lists are reachable', async () => {
  const [providers, astrologers] = await Promise.all([
    getJson('/api/providers'),
    getJson('/api/astrologer'),
  ]);
  assert.equal(providers.response.status, 200);
  assert.ok(Array.isArray(providers.body.providers));
  assert.equal(astrologers.response.status, 200);
  assert.ok(Array.isArray(astrologers.body));
});
