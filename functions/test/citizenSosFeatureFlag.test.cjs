const test = require('node:test');
const assert = require('node:assert/strict');
const { isCitizenSosIntakeEnabled } = require('../lib/citizenSosFeatureFlag.js');

test('citizen SOS intake is disabled when the environment flag is absent', () => {
  assert.equal(isCitizenSosIntakeEnabled({}), false);
});

test('citizen SOS intake is disabled for values other than the exact string true', () => {
  for (const value of ['false', 'TRUE', '1', 'yes', '', undefined]) {
    assert.equal(
      isCitizenSosIntakeEnabled({ FIREBUDDY_CITIZEN_SOS_INTAKE_ENABLED: value }),
      false,
    );
  }
});

test('citizen SOS intake is enabled only by the exact string true', () => {
  assert.equal(
    isCitizenSosIntakeEnabled({ FIREBUDDY_CITIZEN_SOS_INTAKE_ENABLED: 'true' }),
    true,
  );
});
