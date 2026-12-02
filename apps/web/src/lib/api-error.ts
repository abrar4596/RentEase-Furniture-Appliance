function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function getApiErrorMessage(payload: unknown, fallbackMessage: string): string {
  if (payload instanceof Error) return payload.message;
  if (!isRecord(payload) || !isRecord(payload.error)) return fallbackMessage;

  const apiError = payload.error;
  const message =
    typeof apiError.message === 'string' && apiError.message.length > 0
      ? apiError.message
      : fallbackMessage;
  if (!Array.isArray(apiError.details)) return message;

  const details = apiError.details.flatMap((detail) => {
    if (!isRecord(detail) || typeof detail.message !== 'string') return [];
    const path = typeof detail.path === 'string' && detail.path.length > 0 ? detail.path : null;
    return [path ? `${path}: ${detail.message}` : detail.message];
  });

  return details.length > 0 ? `${message}: ${details.join('; ')}` : message;
}
