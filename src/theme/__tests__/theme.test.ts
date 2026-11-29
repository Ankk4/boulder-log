import { describe, it, expect } from 'vitest';
import { createAppTheme, DEFAULT_THEME_MODE } from '../theme';
import { brand, contrastRatio } from '../brand';

describe('createAppTheme', () => {
  it('returns light token colors', () => {
    const t = createAppTheme('light');
    expect(t.palette.mode).toBe('light');
    expect(t.palette.primary.main).toBe('#3F4A52');
    expect(t.palette.secondary.main).toBe('#C47F4A');
    expect(t.palette.background.default).toBe('#F7F4EF');
    expect(t.palette.background.paper).toBe('#FFFFFF');
  });

  it('returns dark token colors', () => {
    const t = createAppTheme('dark');
    expect(t.palette.mode).toBe('dark');
    expect(t.palette.primary.main).toBe('#A9B4BC');
    expect(t.palette.secondary.main).toBe('#E0A574');
    expect(t.palette.background.default).toBe('#1C1F22');
    expect(t.palette.background.paper).toBe('#26292D');
  });

  it('reduced motion defaults to system', () => {
    expect(createAppTheme('light').motion.reducedMotion).toBe('system');
  });

  it('reduced motion follows the argument', () => {
    expect(createAppTheme('light', 'always').motion.reducedMotion).toBe('always');
    expect(createAppTheme('dark', 'never').motion.reducedMotion).toBe('never');
  });

  it('default mode is dark', () => {
    expect(DEFAULT_THEME_MODE).toBe('dark');
  });

  it('uses the system font stack', () => {
    expect(createAppTheme('light').typography.fontFamily).toMatch(/^system-ui/);
  });

  it('contains vertical overscroll on html and body', () => {
    const overrides = createAppTheme('dark').components?.MuiCssBaseline?.styleOverrides;
    expect(overrides).toMatchObject({
      html: { overscrollBehaviorY: 'contain' },
      body: { overscrollBehaviorY: 'contain' },
    });
  });

  it.each(['light', 'dark'] as const)('%s text pairings reach 4.5:1', (mode) => {
    const p = createAppTheme(mode).palette;
    expect(contrastRatio(p.primary.contrastText, p.primary.main)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(p.secondary.contrastText, p.secondary.main)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(p.text.primary, p.background.default)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(p.text.primary, p.background.paper)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(brand[mode].textSecondary, p.background.default)).toBeGreaterThanOrEqual(
      4.5,
    );
  });
});

describe('phase colours', () => {
  it.each(['light', 'dark'] as const)('%s phase colours reach 4.5:1', (mode) => {
    const phase = createAppTheme(mode).palette.phase;
    expect(phase).toBeDefined();
    for (const key of ['prepare', 'work', 'rest'] as const) {
      expect(contrastRatio(phase[key].text, phase[key].bg)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('outlined buttons', () => {
  it.each(['light', 'dark'] as const)('outlined primary buttons get a tonal fill (%s)', (mode) => {
    const t = createAppTheme(mode);
    const variants = t.components?.MuiButton?.variants ?? [];
    const v = variants.find(
      (x) =>
        typeof x.props === 'object' &&
        'variant' in x.props &&
        x.props.variant === 'outlined' &&
        'color' in x.props &&
        x.props.color === 'primary',
    );
    expect(v).toBeDefined();
    const style = v?.style as Record<string, unknown>;
    expect(style.backgroundColor).toMatch(/^rgba\(/);
    expect(style.borderColor).toBe(t.palette.primary.main);
    expect(style.color).toBe(t.palette.text.primary);
  });
});

describe('contrastRatio', () => {
  it('gives 21 for black on white', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
  });
  it('gives 1 for identical colors', () => {
    expect(contrastRatio('#C47F4A', '#C47F4A')).toBeCloseTo(1, 5);
  });
});
