import { fileURLToPath } from 'node:url';

import { decomposeKeys } from '@bemedev/decompose';
import { run } from 'cmd-ts';
import editJson from 'edit-json-file';
import { safeParse } from 'valibot';
import { afterAll, beforeAll, describe, expect, test } from 'vite-plus/test';

const testDir = process.cwd();
const libraryDir = fileURLToPath(new URL('../../../../codebase', import.meta.url));

describe('Test the .codebase analysis module', () => {
  let json: any;
  let keys: string[] = [];
  let cliModule: typeof import('../../../../codebase/src/cli/cli');
  let constantsModule: typeof import('../../../../codebase/src/constants');
  let schemasModule: typeof import('../../../../codebase/src/schemas');

  beforeAll(async () => {
    process.chdir(libraryDir);
    cliModule = await import('../../../../codebase/src/cli/cli');
    constantsModule = await import('../../../../codebase/src/constants');
    schemasModule = await import('../../../../codebase/src/schemas');
  });

  afterAll(() => {
    process.chdir(testDir);
  });

  test('#00 => Generate the .json file', () => run(cliModule.cli, []));

  test('#01 => Read the .json file', () => {
    console.warn('Reading JSON file...');
    json = editJson(constantsModule.DEFAULT_CODEBASE_FILE).read();
    console.warn('File read successfully!');
  });

  test(`#02 => the JSON file is defined`, () => {
    expect(json).toBeDefined();
  });

  test('#03 => Get the keys of the .json file', () => {
    keys = decomposeKeys.low(json);
  });

  test('#04 => the keys are defined', () => {
    expect(keys).toBeDefined();
  });

  test('#05 => the keys are not empty', () => {
    expect(keys.length).toBeGreaterThan(0);
  });

  describe('#06 => the keys are correct', () => {
    test('STATS.files', () => {
      expect(keys).toContain('STATS.files');
    });

    test('STATS.imports', () => {
      expect(keys).toContain('STATS.imports');
    });

    test('STATS.exports', () => {
      expect(keys).toContain('STATS.exports');
    });

    test('CODEBASE_ANALYSIS', () => {
      expect(keys).toContain('CODEBASE_ANALYSIS');
    });
  });

  test('#07 => the JSON file respects the format', () => {
    const actual = safeParse(
      schemasModule.CodebaseAnalysisSchema,
      json.CODEBASE_ANALYSIS,
    ).success;

    expect(actual).toBe(true);
  });
});
