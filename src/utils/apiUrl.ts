const configuredApiUrl = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '');

export function apiUrl(path: string): string {
  const baseUrl = configuredApiUrl || window.location.origin;
  return new URL(path, baseUrl).toString();
}

export function webSocketUrl(): string {
  const baseUrl = configuredApiUrl || window.location.origin;
  const url = new URL(baseUrl);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.pathname = '/ws';
  url.search = '';
  url.hash = '';
  return url.toString();
}
