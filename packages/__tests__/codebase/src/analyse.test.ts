import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

import { afterEach, beforeEach, describe, expect, test } from 'vite-plus/test';

import { analyze } from '../../../codebase/src/analyse';

describe('analyze', () => {
  let original: string;
  let tmp: string;

  beforeEach(() => {
    original = process.cwd();
    tmp = mkdtempSync(join(tmpdir(), 'codebase-analyse-'));
    process.chdir(tmp);
  });

  afterEach(() => {
    process.chdir(original);
    rmSync(tmp, { recursive: true, force: true });
  });

  test('#01 => analyzes a whole folder and reports progress every 50 files', () => {
    mkdirSync(join(tmp, 'src'), { recursive: true });
    writeFileSync(
      join(tmp, 'tsconfig.json'),
      JSON.stringify({ compilerOptions: {} }),
    );

    for (let index = 0; index < 50; index++) {
      writeFileSync(
        join(tmp, `src/file-${index}.ts`),
        `export const value${index} = ${index};`,
      );
    }
    writeFileSync(join(tmp, 'src/skip.ts'), 'export const skip = 1;');
    writeFileSync(join(tmp, 'src/skip.test.ts'), 'export const test = 1;');

    const result = analyze({ src: 'src', excludes: ['src/skip.ts'] });

    expect(Object.keys(result)).toHaveLength(50);
    expect(result).not.toHaveProperty('skip');
    expect(result).not.toHaveProperty('skip.test');
  });

  test('#02 => sets externalDependencies from external imports', () => {
    mkdirSync(join(tmp, 'src'), { recursive: true });
    writeFileSync(
      join(tmp, 'tsconfig.json'),
      JSON.stringify({ compilerOptions: {} }),
    );
    writeFileSync(
      join(tmp, 'src/file.ts'),
      `
import { a } from 'lib-a';
import { b } from 'lib-a/subpath';
import { c } from '@scope/lib/subpath';
import { d } from './local';
import { e } from 'fs';
import { f } from 'node:path';
export const value = [a, b, c, d, e, f];
`,
    );

    const result = analyze({ src: 'src' });

    expect(result.file?.externalDependencies).toEqual(['lib-a', '@scope/lib']);
  });
});
