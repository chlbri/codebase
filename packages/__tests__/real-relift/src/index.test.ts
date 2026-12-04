import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { lift } from '@bemedev/codebase';

const pkgDir = process.cwd();
const srcDir = join(pkgDir, 'src');
const codebaseDir = join(srcDir, '.bemedev');
const configPath = join(pkgDir, '.bemedev.json');
const outsidePath = join(srcDir, 'index.ts');

const FILES: Record<string, string> = {
  'src/index.ts': `import { kept } from '#bemedev/kept';
import { keptToken } from '#bemedev/tokens';
import { usedImport } from '#bemedev/imports';

export const outside = [kept, keptToken, usedImport];
`,
  'src/.bemedev/kept.ts': `export const kept = 1;
`,
  'src/.bemedev/tokens.ts': `export const keptToken = 2;
export const unusedToken = 3;
`,
  'src/.bemedev/imports.ts': `import { unusedHelper } from './helper';

export const usedImport = 4;
`,
  'src/.bemedev/helper.ts': `export const unusedHelper = 5;
`,
  'src/.bemedev/nested/orphan.ts': `export const orphan = 6;
`,
};

const JSON_FILES = ['kept', 'tokens', 'imports', 'helper', 'nested/orphan'];

const ANALYSIS = {
  kept: { relativePath: 'kept.ts', exports: [{ name: 'kept' }] },
  tokens: { relativePath: 'tokens.ts', exports: [{ name: 'keptToken' }] },
  imports: { relativePath: 'imports.ts', exports: [{ name: 'usedImport' }] },
  helper: { relativePath: 'helper.ts', exports: [{ name: 'unusedHelper' }] },
  'nested/orphan': {
    relativePath: 'nested/orphan.ts',
    exports: [{ name: 'orphan' }],
  },
} as any;

const readConfig = () =>
  JSON.parse(readFileSync(configPath, 'utf8')) as { files: string[] };

const removeFixtures = () => {
  rmSync(codebaseDir, { recursive: true, force: true });
  rmSync(configPath, { force: true });
  rmSync(outsidePath, { force: true });
};

const writeFixtures = () => {
  for (const [relativePath, text] of Object.entries(FILES)) {
    const filePath = join(pkgDir, relativePath);
    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(filePath, text);
  }

  writeFileSync(
    configPath,
    JSON.stringify({ version: '1.0.0', path: '.bemedev', files: JSON_FILES }),
  );
};

describe('#01 => Re-lift', () => {
  let first: any;
  let second: any;

  beforeAll(() => {
    removeFixtures();
    writeFixtures();

    first = lift(ANALYSIS, '.bemedev.json');
    second = lift(ANALYSIS, '.bemedev.json');
  }, 60_000);

  afterAll(removeFixtures);

  describe('#01 => first lift', () => {
    test('#01 => removes unused tokens', () => {
      expect(first.tokens).toEqual(['orphan', 'unusedHelper', 'unusedToken']);
    });

    test('#02 => removes unused imports', () => {
      expect(first.imports.join(' ')).toContain('unusedHelper');
    });

    test('#03 => removes empty files', () => {
      expect(first.files).toEqual(['helper', 'nested/orphan']);
    });

    test('#04 => removes empty directories', () => {
      expect(first.directories).toEqual(['nested']);
    });

    test('#05 => keeps the used file "kept"', () => {
      expect(existsSync(join(codebaseDir, 'kept.ts'))).toBe(true);
    });

    test('#06 => keeps the used file "tokens"', () => {
      expect(existsSync(join(codebaseDir, 'tokens.ts'))).toBe(true);
    });

    test('#07 => keeps the used file "imports"', () => {
      expect(existsSync(join(codebaseDir, 'imports.ts'))).toBe(true);
    });

    test('#08 => deletes the empty file "helper"', () => {
      expect(existsSync(join(codebaseDir, 'helper.ts'))).toBe(false);
    });

    test('#09 => deletes the empty directory "nested"', () => {
      expect(existsSync(join(codebaseDir, 'nested'))).toBe(false);
    });

    test('#10 => removes "nested/orphan" from the config', () => {
      expect(readConfig().files).not.toContain('nested/orphan');
    });

    test('#11 => removes "helper" from the config', () => {
      expect(readConfig().files).not.toContain('helper');
    });
  });

  describe('#02 => second lift', () => {
    test('#01 => finds no unused tokens', () => {
      expect(second.tokens).toEqual([]);
    });

    test('#02 => finds no unused imports', () => {
      expect(second.imports).toEqual([]);
    });

    test('#03 => finds no empty files', () => {
      expect(second.files).toEqual([]);
    });

    test('#04 => finds no empty directories', () => {
      expect(second.directories).toEqual([]);
    });

    test('#05 => keeps the used file "kept"', () => {
      expect(existsSync(join(codebaseDir, 'kept.ts'))).toBe(true);
    });

    test('#06 => keeps the used file "tokens"', () => {
      expect(existsSync(join(codebaseDir, 'tokens.ts'))).toBe(true);
    });

    test('#07 => keeps the used file "imports"', () => {
      expect(existsSync(join(codebaseDir, 'imports.ts'))).toBe(true);
    });
  });
});
