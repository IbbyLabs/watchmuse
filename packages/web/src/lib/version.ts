// Read once per page load and shared. Resolves to null when the API is unreachable,
// and the footer hides the version.
let cached: Promise<string | null> | null = null;

export function fetchVersion(): Promise<string | null> {
  if (!cached) {
    cached = fetch('/api/health')
      .then((res) => res.json() as Promise<{ version?: string }>)
      .then((body) => body.version ?? null)
      .catch(() => null);
  }
  return cached;
}
