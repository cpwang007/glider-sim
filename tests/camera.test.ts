import { describe, expect, it } from 'vitest';
import { cameraMode } from '../src/scene';

describe('camera mode', () => {
  it('keeps chase and side, and treats a saved fit mode as chase', () => {
    expect(cameraMode(null)).toBe('chase');
    expect(cameraMode(undefined)).toBe('chase');
    expect(cameraMode('chase')).toBe('chase');
    expect(cameraMode('side')).toBe('side');
    expect(cameraMode('fit')).toBe('chase');
    expect(cameraMode('Fit view')).toBe('chase');
  });
});
