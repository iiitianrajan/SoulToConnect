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

test('the verified pandit provider list is publicly reachable', async () => {
  const { response, body } = await getJson('/api/providers');
  assert.equal(response.status, 200);
  assert.ok(Array.isArray(body.providers));
  assert.ok(body.providers.every((provider) => provider.type === 'pandit'));

  if (body.providers.length > 0) {
    const details = await getJson(`/api/providers/${encodeURIComponent(body.providers[0]._id)}`);
    assert.equal(details.response.status, 200);
    assert.equal(details.body.provider.type, 'pandit');
    assert.ok(Array.isArray(details.body.provider.offerings));
  }
});
