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

import { afterEach, beforeEach, describe, expect, test } from 'vite-plus/test';

import { cleanup } from '../../../../codebase/src/functions/cleanup';

describe('cleanup', () => {
  let original: string;
  let tmp: string;

  beforeEach(() => {
    original = process.cwd();
    tmp = mkdtempSync(join(tmpdir(), 'codebase-cleanup-'));
    process.chdir(tmp);
  });

  afterEach(() => {
    process.chdir(original);
    rmSync(tmp, { recursive: true, force: true });
  });

  test('#01 => removes the generated folder', () => {
    mkdirSync(join(tmp, 'generated/nested'), { recursive: true });

    cleanup('generated');

    expect(existsSync(join(tmp, 'generated'))).toBe(false);
  });

  test('#02 => does nothing when the folder is missing', () => {
    expect(() => cleanup('missing')).not.toThrow();
  });

  test('#03 => removes the folder and the configuration file', () => {
    mkdirSync(join(tmp, 'generated'));
    writeFileSync(join(tmp, '.project.json'), '{}');

    cleanup.all('generated', '.project.json');

    expect(existsSync(join(tmp, 'generated'))).toBe(false);
    expect(existsSync(join(tmp, '.project.json'))).toBe(false);
  });

  test('#04 => removes the folder when the configuration file is missing', () => {
    mkdirSync(join(tmp, 'generated'));

    cleanup.all('generated', '.project.json');

    expect(existsSync(join(tmp, 'generated'))).toBe(false);
  });

  test('#05 => resets the files list of the configuration', () => {
    writeFileSync(
      join(tmp, '.project.json'),
      JSON.stringify({ path: 'generated', files: ['a', 'b'] }),
    );

    cleanup.files('.project.json');

    const config = JSON.parse(readFileSync(join(tmp, '.project.json'), 'utf8'));
    expect(config.files).toEqual([]);
    expect(config.path).toBe('generated');
  });
});
