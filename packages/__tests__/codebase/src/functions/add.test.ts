import {
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test';

import { add } from '../../../../codebase/src/functions/add';
import {
  installDependencies,
  runScripts,
} from '../../../../codebase/src/functions/install';

vi.mock('../../../../codebase/src/functions/install', () => ({
  installDependencies: vi.fn(() => true),
  runScripts: vi.fn(() => true),
}));

const file = (relativePath: string, extra: Record<string, unknown> = {}) => ({
  relativePath,
  imports: [],
  text: `export const ${relativePath.replace(/\W/g, '_')} = 1;`,
  ...extra,
});

const setup = (files: string[] = []) => {
  const cwd = process.cwd();
  const tmp = realpathSync(mkdtempSync(join(tmpdir(), 'codebase-add-')));
  process.chdir(tmp);
  writeFileSync(
    join(tmp, '.project.json'),
    JSON.stringify({ version: '1.0.0', path: 'generated', files }),
  );
  return { cwd, tmp };
};

describe('add', () => {
  let original: string;
  let tmp: string;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(installDependencies).mockReturnValue(true);
    vi.mocked(runScripts).mockReturnValue(true);
    const context = setup();
    original = context.cwd;
    tmp = context.tmp;
  });

  afterEach(() => {
    process.chdir(original);
    rmSync(tmp, { recursive: true, force: true });
  });

  test('#01 => warns when no path is provided', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(add({}, '.project.json')).toBeUndefined();
    expect(warn).toHaveBeenCalledWith('No files specified for addition.');

    warn.mockRestore();
  });

  test('#02 => creates the requested file and updates the config', () => {
    const analysis = { 'feature/file': file('feature/file.ts') } as any;

    expect(add(analysis, '.project.json', 'feature')).toBe(true);

    expect(existsSync(join(tmp, 'generated/feature/file.ts'))).toBe(true);
    const config = JSON.parse(readFileSync(join(tmp, '.project.json'), 'utf8'));
    expect(config.files).toEqual(['feature/file']);
  });

  test('#03 => adds transitive internal imports', () => {
    const analysis = {
      'feature/a': {
        ...file('feature/a.ts'),
        imports: [{ moduleSpecifier: './b', kind: 'named', namedImports: ['b'] }],
      },
      'feature/b': file('feature/b.ts'),
    } as any;

    expect(add(analysis, '.project.json', 'feature/a')).toBe(true);

    expect(existsSync(join(tmp, 'generated/feature/a.ts'))).toBe(true);
    expect(existsSync(join(tmp, 'generated/feature/b.ts'))).toBe(true);
  });

  test('#04 => installs unique dependencies and runs unique scripts', () => {
    const analysis = {
      a: {
        ...file('a.ts'),
        externalDependencies: ['one', 'two'],
        scripts: ['script-a', 'script-b'],
      },
      b: {
        ...file('b.ts'),
        externalDependencies: ['two', 'three'],
        scripts: ['script-b', 'script-c'],
      },
    } as any;

    expect(add(analysis, '.project.json', 'a', 'b')).toBe(true);

    expect(installDependencies).toHaveBeenCalledWith(['one', 'two', 'three'], tmp);
    expect(runScripts).toHaveBeenCalledWith(
      ['script-a', 'script-b', 'script-c'],
      tmp,
    );
  });

  test('#05 => stops when the dependencies cannot be installed', () => {
    vi.mocked(installDependencies).mockReturnValue(false);
    const analysis = { a: file('a.ts') } as any;

    expect(add(analysis, '.project.json', 'a')).toBe(false);
    expect(runScripts).not.toHaveBeenCalled();
    expect(existsSync(join(tmp, 'generated/a.ts'))).toBe(false);
  });

  test('#06 => stops when a script fails', () => {
    vi.mocked(runScripts).mockReturnValue(false);
    const analysis = { a: file('a.ts') } as any;

    expect(add(analysis, '.project.json', 'a')).toBe(false);
    expect(existsSync(join(tmp, 'generated/a.ts'))).toBe(false);
  });

  test('#07 => returns false when the configuration is invalid', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(add({ a: file('a.ts') } as any, 'missing.json', 'a')).toBe(false);
    expect(error).toHaveBeenCalled();

    error.mockRestore();
  });

  test('#08 => ignores files already present in the configuration', () => {
    process.chdir(original);
    rmSync(tmp, { recursive: true, force: true });
    const context = setup(['a']);
    original = context.cwd;
    tmp = context.tmp;

    expect(add({ a: file('a.ts') } as any, '.project.json', 'a')).toBe(true);

    const config = JSON.parse(readFileSync(join(tmp, '.project.json'), 'utf8'));
    expect(config.files).toEqual(['a']);
  });

  test('#09 => handles cycles, missing imports and deep dependencies', () => {
    const analysis = {
      a: {
        ...file('a.ts'),
        imports: [
          { moduleSpecifier: './b', kind: 'named', namedImports: ['b'] },
          { moduleSpecifier: './c', kind: 'named', namedImports: ['c'] },
          { moduleSpecifier: './missing', kind: 'named', namedImports: ['m'] },
        ],
      },
      b: {
        ...file('b.ts'),
        imports: [
          { moduleSpecifier: './a', kind: 'named', namedImports: ['a'] },
          { moduleSpecifier: './missing', kind: 'named', namedImports: ['m'] },
        ],
      },
      c: {
        ...file('c.ts'),
        imports: [{ moduleSpecifier: './d', kind: 'named', namedImports: ['d'] }],
      },
      d: file('d.ts'),
    } as any;

    expect(add(analysis, '.project.json', 'a', 'b')).toBe(true);

    for (const key of ['a', 'b', 'c', 'd']) {
      expect(existsSync(join(tmp, `generated/${key}.ts`))).toBe(true);
    }
  });

  test('#10 => keeps the configuration when a file cannot be written', () => {
    writeFileSync(join(tmp, 'generated'), '');

    expect(add({ a: file('a.ts') } as any, '.project.json', 'a')).toBe(true);

    const config = JSON.parse(readFileSync(join(tmp, '.project.json'), 'utf8'));
    expect(config.files).toEqual([]);
  });

  test('#11 => filters imports that do not resolve to a known file', () => {
    const analysis = {
      a: {
        ...file('a.ts'),
        imports: [{ moduleSpecifier: './b', kind: 'named', namedImports: ['b'] }],
      },
      b: {
        ...file('b.ts'),
        imports: [
          { moduleSpecifier: './c', kind: 'named', namedImports: ['c'] },
          { moduleSpecifier: './missing', kind: 'named', namedImports: ['m'] },
        ],
      },
      c: file('c.ts'),
    } as any;

    expect(add(analysis, '.project.json', 'a')).toBe(true);

    expect(existsSync(join(tmp, 'generated/a.ts'))).toBe(true);
    expect(existsSync(join(tmp, 'generated/b.ts'))).toBe(true);
    expect(existsSync(join(tmp, 'generated/c.ts'))).toBe(true);
  });
});
