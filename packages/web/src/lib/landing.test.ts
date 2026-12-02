import { describe, expect, it } from 'vitest';
import { HOME, landingPath } from './landing.ts';

describe('landingPath', () => {
  it('lands on Catalogs when nothing was asked for', () => {
    expect(HOME).toBe('/catalogs');
    expect(landingPath(null)).toBe('/catalogs');
    expect(landingPath(undefined)).toBe('/catalogs');
    expect(landingPath({})).toBe('/catalogs');
  });

  it('returns to the app page the guard sent the user away from', () => {
    expect(landingPath({ from: '/settings' })).toBe('/settings');
    expect(landingPath({ from: '/connections?connected=trakt' })).toBe(
      '/connections?connected=trakt',
    );
  });

  it('ignores anything that is not an app page', () => {
    for (const from of [
      '/login',
      '/register',
      'https://evil.example/',
      '//evil.example',
      '/nope',
      42,
    ]) {
      expect(landingPath({ from })).toBe('/catalogs');
    }
  });
});
