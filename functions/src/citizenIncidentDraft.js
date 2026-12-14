const CATEGORIES = new Set(['fire', 'smoke', 'medical', 'hazard', 'other']);
const CONTROL_CHARACTERS = /[\\u0000-\\u001f\\u007f-\\u009f]/;

function isPlainRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasExactKeys(value, required, optional = []) {
  if (!isPlainRecord(value)) return false;
  const keys = Object.keys(value);
  return required.every((key) => Object.prototype.hasOwnProperty.call(value, key))
    && keys.every((key) => required.includes(key) || optional.includes(key));
}

function boundedText(value, min, max) {
  return typeof value === 'string'
    && value.trim() === value
    && value.length >= min
    && value.length <= max
    && !CONTROL_CHARACTERS.test(value);
}

/**
 * Validates an untrusted citizen incident draft without writing data or
 * triggering notifications, dispatch, responder contact, or emergency calls.
 * Location is returned only to the caller; callers must not log this object.
 */
function parseCitizenIncidentDraft(input) {
  if (!hasExactKeys(input, ['category', 'location'], ['description'])) return null;
  if (typeof input.category !== 'string' || !CATEGORIES.has(input.category)) return null;

  if (input.description !== undefined
    && !boundedText(input.description, 1, 500)) return null;

  const location = input.location;
  let parsedLocation;

  if (hasExactKeys(location, ['latitude', 'longitude', 'accuracyMeters'])) {
    const { latitude, longitude, accuracyMeters } = location;
    if (![latitude, longitude, accuracyMeters].every(Number.isFinite)) return null;
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;
    if (accuracyMeters < 0 || accuracyMeters > 10000) return null;
    parsedLocation = { kind: 'coordinates', latitude, longitude, accuracyMeters };
  } else if (hasExactKeys(location, ['description'])) {
    if (!boundedText(location.description, 3, 200)) return null;
    parsedLocation = { kind: 'manual', description: location.description };
  } else {
    return null;
  }

  return {
    category: input.category,
    location: parsedLocation,
    ...(input.description === undefined ? {} : { description: input.description }),
    initialStatus: 'unverified',
    operationalSideEffects: false,
  };
}

module.exports = { parseCitizenIncidentDraft };
