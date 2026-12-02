export const HOME = '/catalogs';

const APP_ROUTES = ['/catalogs', '/connections', '/settings'];

/** Where to go after sign-in: the app page the guard sent the user away from, else Catalogs. */
export function landingPath(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;
  if (typeof from !== 'string') return HOME;
  const path = from.split(/[?#]/)[0];
  return APP_ROUTES.includes(path!) ? from : HOME;
}
