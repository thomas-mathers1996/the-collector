import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, loadSettings, serializeSettings, SETTINGS_VERSION, VOLUME_STEPS, withVolume, type Settings } from '../../src/meta';

describe('settings (Phase 6 plan)', () => {
  it('missing or unreadable text gives the defaults', () => {
    expect(loadSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings('not json')).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings('[]')).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings(JSON.stringify({ version: 1 }))).toEqual(DEFAULT_SETTINGS);
  });

  it('round-trips through serialize and load', () => {
    const settings: Settings = { volume: 0.3, muted: true, fastAnimations: true };
    const text = serializeSettings(settings);
    expect(JSON.parse(text)).toEqual({ version: SETTINGS_VERSION, settings });
    expect(loadSettings(text)).toEqual(settings);
  });

  it('repairs each bad field on its own', () => {
    const text = JSON.stringify({ version: 1, settings: { volume: 'loud', muted: true, fastAnimations: 1 } });
    expect(loadSettings(text)).toEqual({ volume: DEFAULT_SETTINGS.volume, muted: true, fastAnimations: DEFAULT_SETTINGS.fastAnimations });
  });

  it('clamps the volume to 0–1 and rounds it to a step', () => {
    expect(withVolume(DEFAULT_SETTINGS, 2).volume).toBe(1);
    expect(withVolume(DEFAULT_SETTINGS, -1).volume).toBe(0);
    expect(withVolume(DEFAULT_SETTINGS, 0.44).volume).toBe(0.4);
    expect(withVolume(DEFAULT_SETTINGS, Number.NaN).volume).toBe(DEFAULT_SETTINGS.volume);
    expect(loadSettings(JSON.stringify({ version: 1, settings: { volume: 7 } })).volume).toBe(1);
    expect(Number.isInteger(DEFAULT_SETTINGS.volume * VOLUME_STEPS)).toBe(true);
  });

  it('never changes its input', () => {
    const settings = Object.freeze({ ...DEFAULT_SETTINGS });
    const louder = withVolume(settings, 1);
    expect(louder).not.toBe(settings);
    expect(settings).toEqual(DEFAULT_SETTINGS);
  });
});
