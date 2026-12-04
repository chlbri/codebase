import { existsSync, mkdtempSync, readFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test';

import { analyze } from '../../../../codebase/src/analyse';
import {
  generate,
  transformJSON,
} from '../../../../codebase/src/functions/generate';

vi.mock('../../../../codebase/src/analyse', () => ({ analyze: vi.fn() }));

const analysis = {
  a: {
    relativePath: 'a.ts',
    imports: [{ moduleSpecifier: './b', kind: 'named', namedImports: ['b'] }],
    text: 'export const a = 1;',
    exports: [
      { name: 'a', kind: 'named', text: 'export const a = 1;' },
      {
        name: 'b',
        kind: 'named',
        text: 'export { b } from "./b";',
        moduleSpecifier: './b',
      },
    ],
    externalDependencies: ['lib-a'],
    scripts: ['echo a'],
  },
  b: { relativePath: 'b.ts', imports: [], text: 'export const b = 2;' },
} as any;

describe('transformJSON', () => {
  test('#01 => computes the stats and preserves optional fields', () => {
    const result = transformJSON(analysis);

    expect(result.STATS).toEqual({ files: 2, imports: 1, exports: 2 });
    expect(result.CODEBASE_ANALYSIS.a.externalDependencies).toEqual(['lib-a']);
    expect(result.CODEBASE_ANALYSIS.a.scripts).toEqual(['echo a']);
    expect(result.CODEBASE_ANALYSIS.a.exports).toHaveLength(1);
    expect(result.CODEBASE_ANALYSIS.a.exports[0].moduleSpecifier).toBe('./b');
  });
});

describe('generate', () => {
  const cwd = process.cwd();
  let tmp: string;

  beforeEach(() => {
    tmp = mkdtempSync(join(tmpdir(), 'codebase-generate-'));
    process.chdir(tmp);
  });

  afterEach(() => {
    process.chdir(cwd);
    rmSync(tmp, { recursive: true, force: true });
    vi.clearAllMocks();
  });

  test('#01 => appends the codebase suffix and writes the analysis', () => {
    vi.mocked(analyze).mockReturnValue(analysis);

    expect(generate({ output: 'result', src: 'src' })).toBe(true);

    const path = join(tmp, 'result.codebase.json');
    expect(existsSync(path)).toBe(true);
    expect(JSON.parse(readFileSync(path, 'utf8')).STATS.files).toBe(2);
  });

  test('#02 => keeps an output already ending with codebase.json', () => {
    vi.mocked(analyze).mockReturnValue(analysis);

    expect(generate({ output: 'codebase.json', src: 'src' })).toBe(true);
    expect(existsSync(join(tmp, 'codebase.json'))).toBe(true);
  });

  test('#03 => exits when the analysis fails', () => {
    vi.mocked(analyze).mockImplementation(() => {
      throw new Error('boom');
    });
    const exit = vi
      .spyOn(process, 'exit')
      .mockImplementation((() => undefined) as never);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    generate({ output: 'result', src: 'src' });

    expect(error).toHaveBeenCalled();
    expect(exit).toHaveBeenCalledWith(1);

    exit.mockRestore();
    error.mockRestore();
  });
});
