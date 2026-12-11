import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

/**
 * Proves the ESLint guards on src/core actually fire, so a config
 * change cannot silently switch them off.
 */
const eslint = new ESLint();

async function coreRuleIds(code: string, filePath = 'src/core/sample.ts'): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).map((m) => m.ruleId ?? 'fatal');
}

describe('src/core lint guards', () => {
  it.each([
    ['Math.random', 'export const x = Math.random();', 'no-restricted-properties'],
    ['new Date', 'export const x = new Date();', 'no-restricted-globals'],
    ['Date.now', 'export const x = Date.now();', 'no-restricted-globals'],
    ['globalThis.Date', 'export const x = globalThis.Date.now();', 'no-restricted-properties'],
    ['performance.now', 'export const x = performance.now();', 'no-restricted-globals'],
    ['react import', "import { useState } from 'react';\nexport const x = useState;", 'no-restricted-imports'],
    ['react-dom/client import', "import { createRoot } from 'react-dom/client';\nexport const x = createRoot;", 'no-restricted-imports'],
    ['relative ui import', "import { App } from '../ui/App.tsx';\nexport const x = App;", 'no-restricted-imports'],
    ['nested relative ui import', "import { App } from '../../ui/themes/x.ts';\nexport const x = App;", 'no-restricted-imports'],
    ['relative worker import', "import { w } from '../worker/submit.worker.ts';\nexport const x = w;", 'no-restricted-imports'],
  ])('rejects %s', async (_name, code, rule) => {
    expect(await coreRuleIds(code)).toContain(rule);
  });

  it('applies to nested core files', async () => {
    expect(await coreRuleIds('export const x = Math.random();', 'src/core/generator/x.ts')).toContain(
      'no-restricted-properties',
    );
  });

  it('allows plain deterministic code', async () => {
    expect(await coreRuleIds('export const add = (a: number, b: number): number => a + b;')).toEqual([]);
  });

  it('does not restrict UI code', async () => {
    expect(await coreRuleIds('export const x = Date.now();', 'src/ui/clock.ts')).toEqual([]);
  });
});
