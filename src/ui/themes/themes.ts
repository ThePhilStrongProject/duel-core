/** Interface themes, one per computing era. Only rev0 exists in Phase 1. */
import './rev0.css';

export type ThemeId = 'rev0';

export const THEMES: readonly ThemeId[] = ['rev0'];

/** Theme for a hardware tier. Every Phase 1 tier is rev0. */
export function themeForTier(tier: number): ThemeId {
  void tier;
  return 'rev0';
}

export function applyTheme(id: ThemeId, root: HTMLElement = document.documentElement): void {
  root.dataset.theme = id;
}
