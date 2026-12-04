import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

import { Project } from 'ts-morph';
import { afterEach, beforeEach, describe, expect, test } from 'vite-plus/test';

import { lift } from '../../../../../codebase/src/functions/lift/index';

describe('lift', () => {
  let original: string;
  let tmp: string;
  let configPath: string;

  beforeEach(() => {
    original = process.cwd();
    tmp = mkdtempSync(join(tmpdir(), 'codebase-lift-'));
    process.chdir(tmp);
    configPath = '.project.json';
    writeFileSync(
      join(tmp, configPath),
      JSON.stringify({ version: '1.0.0', path: 'generated', files: [] }),
    );
  });

  afterEach(() => {
    process.chdir(original);
    rmSync(tmp, { recursive: true, force: true });
  });

  test('#01 => returns an empty result when the folder is missing', () => {
    expect(lift({} as any, configPath, 'exception', 42)).toEqual({
      tokens: [],
      imports: [],
      directories: [],
      files: [],
    });
  });

  test('#02 => cleans up when nothing is used outside the folder', () => {
    const folder = join(tmp, 'generated');
    mkdirSync(folder);
    writeFileSync(join(folder, 'index.ts'), 'export const a = 1;');
    writeFileSync(
      join(tmp, configPath),
      JSON.stringify({ version: '1.0.0', path: 'generated', files: ['index'] }),
    );

    const result = lift({} as any, configPath);

    expect(result).toEqual({ tokens: [], imports: [], directories: [], files: [] });
    expect(existsSync(folder)).toBe(false);

    const config = JSON.parse(readFileSync(join(tmp, configPath), 'utf8'));
    expect(config.files).toEqual([]);
  });

  test('#03 => keeps an exported declaration used outside the folder', () => {
    const folder = join(tmp, 'generated');
    mkdirSync(folder);
    writeFileSync(join(folder, 'keep.ts'), 'export const foo = 1;');

    const project = new Project({ useInMemoryFileSystem: true });
    project.createSourceFile(join(folder, 'keep.ts'), 'export const foo = 1;', {
      overwrite: true,
    });
    project.createSourceFile(
      join(tmp, 'outside.ts'),
      `import { foo } from './generated/keep';\nconsole.log(foo);`,
      { overwrite: true },
    );

    const analysis = {
      keep: {
        relativePath: 'keep.ts',
        imports: [],
        exports: [{ name: 'foo', kind: 'named', text: 'export const foo = 1;' }],
      },
    } as any;

    const result = lift(analysis, configPath, project);

    expect(result.tokens).toEqual([]);
    expect(result.imports).toEqual([]);
    expect(result.files).toEqual([]);
    expect(result.directories).toEqual([]);
  });

  test('#04 => throws when the configuration has no root', () => {
    writeFileSync(join(tmp, configPath), JSON.stringify({ files: [] }));

    expect(() => lift({} as any, configPath)).toThrow(
      'Root path not found in codebase configuration.',
    );
  });
});
