import {
  DISPATCH_STATUSES,
  type PublicDispatchSummary,
  type PublicDispatchStatus,
} from '../../../functions/src/dispatchSummary';

export type { PublicDispatchSummary };

export function parsePublicDispatchSummary(
  value: unknown,
  expectedId: string,
): PublicDispatchSummary {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Dispatch summary response is malformed.');
  }
  const data = value as Record<string, unknown>;
  if (data.id !== expectedId || typeof data.id !== 'string' || !data.id.trim()
    || [...data.id].some((character) => {
      const code = character.charCodeAt(0);
      return code <= 31 || code >= 127 && code <= 159;
    })) {
    throw new Error('Dispatch summary identity does not match the request.');
  }
  if (typeof data.status !== 'string'
    || !(DISPATCH_STATUSES as readonly string[]).includes(data.status)) {
    throw new Error('Dispatch summary status is invalid.');
  }

  const result: PublicDispatchSummary = {
    id: data.id,
    status: data.status as PublicDispatchStatus,
  };
  if (data.createdAt !== undefined) {
    if (typeof data.createdAt !== 'string' || Number.isNaN(new Date(data.createdAt).getTime())) {
      throw new Error('Dispatch summary timestamp is invalid.');
    }
    result.createdAt = new Date(data.createdAt).toISOString();
  }
  return result;
}
