import { builtinModules } from 'module';

import { SourceFile, SyntaxKind } from 'ts-morph';

import { resolveModuleSpecifier } from './helpers';
import type { ImportInfo } from './schemas';

/**
 * Set of Node.js built-in module names without the `node:` prefix.
 */
const BUILTIN_MODULES = new Set(
  builtinModules.map(moduleName => moduleName.replace(/^node:/, '')),
);

/**
 * Extracts the npm package name from a module specifier.
 * Scoped packages keep their scope, and subpaths are dropped.
 *
 * @param moduleSpecifier - The raw module specifier to normalize.
 * @returns The npm package name.
 */
const getPackageName = (moduleSpecifier: string) => {
  const parts = moduleSpecifier.split('/');
  if (moduleSpecifier.startsWith('@')) return parts.slice(0, 2).join('/');
  return parts[0];
};

/**
 * Lists the unique external packages imported by a file, excluding relative
 * imports, alias imports and Node.js built-in modules.
 *
 * @param imports - The imports of type {@linkcode ImportInfo} to inspect.
 * @returns The unique external package names.
 */
export const getExternalDependencies = (imports: ImportInfo[]): string[] => {
  const dependencies = imports
    .map(({ moduleSpecifier }) => moduleSpecifier)
    .filter(moduleSpecifier => {
      if (
        moduleSpecifier.startsWith('.') ||
        moduleSpecifier.startsWith('/') ||
        moduleSpecifier.startsWith('#')
      ) {
        return false;
      }

      const bareSpecifier = moduleSpecifier.replace(/^node:/, '');
      return !BUILTIN_MODULES.has(bareSpecifier);
    })
    .map(getPackageName);

  return Array.from(new Set(dependencies));
};

/**
 * Analyzes all static and dynamic imports of a source file.
 *
 * @param sourceFile - The ts-morph {@linkcode SourceFile} to analyze.
 * @returns The analyzed imports of type {@linkcode ImportInfo}.
 */
export const analyzeImports = (sourceFile: SourceFile): ImportInfo[] => {
  const imports: ImportInfo[] = [];

  // Import declarations (import ... from '...')
  sourceFile.getImportDeclarations().forEach(importDecl => {
    // Determine if this is a type-only import
    const isTypeOnly = importDecl.isTypeOnly();

    const rawModuleSpecifier = importDecl.getModuleSpecifierValue();
    const moduleSpecifier = resolveModuleSpecifier(sourceFile, rawModuleSpecifier);

    // Import default
    const defaultImport = importDecl.getDefaultImport();
    if (defaultImport) {
      imports.push({
        moduleSpecifier,
        kind: 'default',
        default: defaultImport.getText(),
        isTypeOnly,
      });
    }

    // Import namespace (* as name)
    const namespaceImport = importDecl.getNamespaceImport();
    if (namespaceImport) {
      imports.push({
        moduleSpecifier,
        kind: 'namespace',
        default: namespaceImport.getText(),
        isTypeOnly,
      });
    }

    // Named imports ({ name1, name2 })
    const namedImports = importDecl.getNamedImports();
    if (namedImports.length > 0) {
      imports.push({
        moduleSpecifier,
        kind: 'named',
        namedImports: namedImports.map(ni => ni.getName()),
        isTypeOnly,
      });
    }

    // Side-effect import (import '...')
    if (!defaultImport && !namespaceImport && namedImports.length === 0) {
      imports.push({ moduleSpecifier, kind: 'side-effect', isTypeOnly });
    }
  });

  // Dynamic imports (import('...'))
  sourceFile.getDescendantsOfKind(SyntaxKind.CallExpression).forEach(callExpr => {
    if (callExpr.getExpression().getKind() === SyntaxKind.ImportKeyword) {
      const arg = callExpr.getArguments()[0];
      if (arg && arg.getKind() === SyntaxKind.StringLiteral) {
        const rawModuleSpecifier = arg.getText().replace(/['"]/g, '');
        const moduleSpecifier = resolveModuleSpecifier(
          sourceFile,
          rawModuleSpecifier,
        );
        imports.push({ moduleSpecifier, kind: 'side-effect', isDynamic: true });
      }
    }
  });

  return imports;
};

/**
 * Builds normalized import statement strings from analyzed imports.
 *
 * @param imports - The imports of type {@linkcode ImportInfo} to render.
 * @returns The generated import statements.
 */
export const buildImportStrings = (imports: ImportInfo[]) => {
  return imports.map(imp => {
    switch (imp.kind) {
      case 'named': {
        const namedImports = imp.namedImports?.join(', ') || '';
        return `import ${imp.isTypeOnly ? 'type ' : ''}{ ${namedImports} } from '${imp.moduleSpecifier}';`;
      }
      case 'namespace':
        return `import ${imp.isTypeOnly ? 'type ' : ''}* as ${imp.default} from '${imp.moduleSpecifier}';`;
      case 'side-effect': {
        if (imp.isDynamic) {
          return `// Dynamic import: import('${imp.moduleSpecifier}')`;
        }
        return `import '${imp.moduleSpecifier}';`;
      }

      case 'default':
        return `import ${imp.isTypeOnly ? 'type ' : ''}${imp.default} from '${imp.moduleSpecifier}';`;
      default:
        return '';
    }
  });
};
