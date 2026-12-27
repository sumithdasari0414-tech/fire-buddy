const test = require('node:test');
const assert = require('node:assert/strict');
const { areDirectoryFeedsEnabled } = require('../lib/directoryFeedFeatureFlag');

test('directory feeds stay disabled by default and in production', () => {
  assert.equal(areDirectoryFeedsEnabled({}), false);
  assert.equal(areDirectoryFeedsEnabled({ FIREBUDDY_DIRECTORY_FEEDS_ENABLED: 'true', FIREBUDDY_BACKEND_ENV: 'production' }), false);
  assert.equal(areDirectoryFeedsEnabled({ FIREBUDDY_DIRECTORY_FEEDS_ENABLED: 'TRUE', FIREBUDDY_BACKEND_ENV: 'staging' }), false);
  assert.equal(areDirectoryFeedsEnabled({ FIREBUDDY_DIRECTORY_FEEDS_ENABLED: 'false', FIREBUDDY_BACKEND_ENV: 'staging' }), false);
});

test('directory feeds require exact true plus staging environment', () => {
  assert.equal(areDirectoryFeedsEnabled({ FIREBUDDY_DIRECTORY_FEEDS_ENABLED: 'true', FIREBUDDY_BACKEND_ENV: 'staging' }), true);
});
