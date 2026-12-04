import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

import { Project } from 'ts-morph';
import { describe, expect, test, vi } from 'vite-plus/test';

import {
  createTypesStructure,
  getFolderPath,
  getSrcDir,
  hasNoDeclarations,
  pathToJsonKey,
  resolveModuleSpecifier,
  toArray,
  transformModule,
  writeFileAnalysis,
} from '../../../codebase/src/helpers';

describe('hasNoDeclarations', () => {
  const project = new Project();

  describe('#01 => returning true', () => {
    test('#01 => with empty file returns true', () => {
      const file = project.createSourceFile('src/empty.ts', '', { overwrite: true });
      expect(hasNoDeclarations(file)).toBe(true);
    });

    test('#02 => with only imports/exports returns true', () => {
      const file = project.createSourceFile(
        'src/imports-exports.ts',
        `
        import { a } from './a';
        export * from './b';
        export { a };
        `,
        { overwrite: true },
      );
      expect(hasNoDeclarations(file)).toBe(true);
    });
  });

  describe('#02 => returning false', () => {
    test('#01 => with class declaration returns false', () => {
      const file = project.createSourceFile('src/class.ts', 'class A {}', {
        overwrite: true,
      });
      expect(hasNoDeclarations(file)).toBe(false);
    });

    test('#02 => with function declaration returns false', () => {
      const file = project.createSourceFile('src/function.ts', 'function a() {}', {
        overwrite: true,
      });
      expect(hasNoDeclarations(file)).toBe(false);
    });

    test('#03 => with variable declaration returns false', () => {
      const file = project.createSourceFile('src/variable.ts', 'const a = 1;', {
        overwrite: true,
      });
      expect(hasNoDeclarations(file)).toBe(false);
    });

    test('#04 => with type alias declaration returns false', () => {
      const file = project.createSourceFile('src/type.ts', 'type A = string;', {
        overwrite: true,
      });
      expect(hasNoDeclarations(file)).toBe(false);
    });

    test('#05 => with interface declaration returns false', () => {
      const file = project.createSourceFile('src/interface.ts', 'interface A {}', {
        overwrite: true,
      });
      expect(hasNoDeclarations(file)).toBe(false);
    });

    test('#06 => with enum declaration returns false', () => {
      const file = project.createSourceFile('src/enum.ts', 'enum A {}', {
        overwrite: true,
      });
      expect(hasNoDeclarations(file)).toBe(false);
    });

    test('#08 => with namespace declaration returns false', () => {
      const file = project.createSourceFile('src/namespace.ts', 'namespace A {}', {
        overwrite: true,
      });
      expect(hasNoDeclarations(file)).toBe(false);
    });
  });
});

describe('resolveModuleSpecifier', () => {
  test('#01 => resolves tsconfig paths and strips the extension', () => {
    const project = new Project({
      compilerOptions: { baseUrl: '.', paths: { '#/*': ['./src/*'] } },
    });
    const sourceFile = project.createSourceFile('src/file.ts', '', {
      overwrite: true,
    });

    expect(resolveModuleSpecifier(sourceFile, '#/functions/add.ts')).toBe(
      './functions/add',
    );
  });

  test('#02 => returns the specifier when there are no paths', () => {
    const project = new Project();
    const sourceFile = project.createSourceFile('src/file.ts', '', {
      overwrite: true,
    });

    expect(resolveModuleSpecifier(sourceFile, './local')).toBe('./local');
  });

  test('#03 => returns the specifier when no pattern matches', () => {
    const project = new Project({
      compilerOptions: { baseUrl: '.', paths: { '#/*': ['./src/*'] } },
    });
    const sourceFile = project.createSourceFile('src/file.ts', '', {
      overwrite: true,
    });

    expect(resolveModuleSpecifier(sourceFile, '@scope/pkg')).toBe('@scope/pkg');
  });

  test('#04 => handles mappings without a wildcard', () => {
    const project = new Project({
      compilerOptions: { baseUrl: '.', paths: { '#exact': ['./src/exact'] } },
    });
    const sourceFile = project.createSourceFile('src/file.ts', '', {
      overwrite: true,
    });

    expect(resolveModuleSpecifier(sourceFile, '#exact')).toBe('./exact');
  });

  test('#05 => handles mappings without a baseUrl', () => {
    const project = new Project({
      compilerOptions: { paths: { '#/*': ['./src/*'] } },
    });
    const sourceFile = project.createSourceFile('src/file.ts', '', {
      overwrite: true,
    });

    expect(resolveModuleSpecifier(sourceFile, '#/functions/add')).toBe(
      './functions/add',
    );
  });

  test('#06 => keeps a relative resolution starting with a dot', () => {
    const project = new Project({
      compilerOptions: { baseUrl: '.', paths: { '#/*': ['./src/*'] } },
    });
    const sourceFile = project.createSourceFile('src/nested/file.ts', '', {
      overwrite: true,
    });

    const result = resolveModuleSpecifier(sourceFile, '#/functions/add');

    expect(result.startsWith('.')).toBe(true);
  });
});

describe('transformModule', () => {
  test('#01 => resolves a module relative to the current file', () => {
    expect(
      transformModule({
        relativePath: 'src/nested/file.ts',
        moduleSpecifier: '../other',
      }),
    ).toBe('src/other');
  });
});

describe('pathToJsonKey', () => {
  test('#01 => replaces the file name with the provided name', () => {
    expect(pathToJsonKey('features/arrays/types.ts', 'types')).toBe(
      'features/arrays/types',
    );
  });
});

describe('toArray', () => {
  test('#01 => returns an empty array for undefined', () => {
    expect(toArray()).toEqual([]);
  });

  test('#02 => wraps a single value', () => {
    expect(toArray('a')).toEqual(['a']);
  });

  test('#03 => keeps an array as is', () => {
    const value = ['a', 'b'];
    expect(toArray(value)).toBe(value);
  });
});

describe('getSrcDir', () => {
  test('#01 => returns the src folder when it exists', () => {
    const cwd = process.cwd();
    const tmp = realpathSync(mkdtempSync(join(tmpdir(), 'codebase-src-')));

    try {
      mkdirSync(join(tmp, 'src'));
      process.chdir(tmp);
      expect(getSrcDir()).toBe(join(tmp, 'src'));
    } finally {
      process.chdir(cwd);
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  test('#02 => returns the current directory when src is missing', () => {
    const cwd = process.cwd();
    const tmp = realpathSync(mkdtempSync(join(tmpdir(), 'codebase-src-')));

    try {
      process.chdir(tmp);
      expect(getSrcDir()).toBe(tmp);
    } finally {
      process.chdir(cwd);
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe('getFolderPath', () => {
  test('#01 => joins the source directory and the root', () => {
    const cwd = process.cwd();
    const tmp = realpathSync(mkdtempSync(join(tmpdir(), 'codebase-folder-')));

    try {
      process.chdir(tmp);
      expect(getFolderPath('.bemedev')).toBe(join(tmp, '.bemedev'));
    } finally {
      process.chdir(cwd);
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe('writeFileAnalysis', () => {
  test('#01 => writes the file and returns its json key', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'codebase-write-'));

    try {
      const key = writeFileAnalysis(
        {
          relativePath: 'features/types.ts',
          imports: [],
          text: 'export type A = string;',
        },
        tmp,
      );

      expect(key).toBe('features/types');
      expect(readFileSync(join(tmp, 'features/types.ts'), 'utf8')).toBe(
        'export type A = string;',
      );
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  test('#02 => returns the error when the file cannot be written', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'codebase-write-'));
    const blocker = join(tmp, 'blocker');
    writeFileSync(blocker, '');
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    try {
      const result = writeFileAnalysis(
        { relativePath: 'types.ts', imports: [], text: '' },
        blocker,
      );

      expect(result).toBeUndefined();
      expect(error).toHaveBeenCalled();
    } finally {
      error.mockRestore();
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe('createTypesStructure', () => {
  test('#01 => writes only types and constants files', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'codebase-types-'));

    try {
      const paths = createTypesStructure(tmp, {
        types: {
          relativePath: 'types.ts',
          imports: [],
          text: 'export type A = string;',
        },
        constants: {
          relativePath: 'constants.ts',
          imports: [],
          text: 'export const A = 1;',
        },
        other: {
          relativePath: 'other.ts',
          imports: [],
          text: 'export const B = 2;',
        },
      } as any);

      expect(paths.sort()).toEqual(['constants', 'types']);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  test('#02 => reports a file that cannot be created', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'codebase-types-'));
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let first = true;
    const bad = {
      get relativePath() {
        if (first) {
          first = false;
          throw new Error('boom');
        }
        return 'bad.ts';
      },
      imports: [],
      text: '',
    };

    try {
      const paths = createTypesStructure(tmp, { types: bad } as any);

      expect(paths).toEqual([]);
      expect(error).toHaveBeenCalled();
    } finally {
      error.mockRestore();
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});
