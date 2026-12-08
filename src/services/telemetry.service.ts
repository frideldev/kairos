type ClientErrorKind = 'runtime' | 'unhandled_promise';

const configuredEndpoint = import.meta.env.VITE_KAIROS_TELEMETRY_URL?.trim();
const maxClientErrorsPerPage = 10;

export function initializeTelemetry(): void {
  if (!configuredEndpoint || typeof window === 'undefined') return;

  let endpoint: URL;
  try {
    endpoint = new URL(configuredEndpoint, window.location.origin);
  } catch {
    console.error('Kairos telemetry is disabled: the configured endpoint is not a valid URL.');
    return;
  }

  if (endpoint.origin !== window.location.origin) {
    console.error('Kairos telemetry is disabled: the endpoint must use the current origin.');
    return;
  }

  const send = (payload: Record<string, string | number>) => {
    void fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'omit',
      keepalive: true,
      referrerPolicy: 'no-referrer',
    }).then((response) => {
      if (!response.ok) console.warn('Kairos telemetry endpoint returned an unsuccessful response.');
    }).catch(() => {
      console.warn('Kairos telemetry event could not be delivered.');
    });
  };

  void import('web-vitals')
    .then(({ onCLS, onFCP, onINP, onLCP, onTTFB }) => {
      onCLS((metric) => send({ type: 'web_vital', name: metric.name, value: metric.value, rating: metric.rating }));
      onFCP((metric) => send({ type: 'web_vital', name: metric.name, value: metric.value, rating: metric.rating }));
      onINP((metric) => send({ type: 'web_vital', name: metric.name, value: metric.value, rating: metric.rating }));
      onLCP((metric) => send({ type: 'web_vital', name: metric.name, value: metric.value, rating: metric.rating }));
      onTTFB((metric) => send({ type: 'web_vital', name: metric.name, value: metric.value, rating: metric.rating }));
    })
    .catch(() => {
      console.warn('Kairos telemetry could not load web-vitals.');
    });

  let clientErrorCount = 0;
  const reportClientError = (kind: ClientErrorKind) => {
    if (clientErrorCount >= maxClientErrorsPerPage) return;
    clientErrorCount += 1;
    send({ type: 'client_error', kind });
  };

  window.addEventListener('error', () => reportClientError('runtime'));
  window.addEventListener('unhandledrejection', () => reportClientError('unhandled_promise'));
}
