import { join, relative } from 'path';

import { Project } from 'ts-morph';
import * as v from 'valibot';

import { addJSDocToSourceText } from './analyse.utils';
import { analyzeExports } from './exports';
import { toArray } from './helpers';
import {
  analyzeImports,
  buildImportStrings,
  getExternalDependencies,
} from './imports';
import { CodebaseAnalysisSchema } from './schemas';
import { pathToDotNotation } from './utils';

/**
 * Options used to analyze a TypeScript codebase.
 *
 * @property src - The source directory to analyze.
 * @property excludes - Optional glob pattern or list of patterns to exclude.
 */
export type AnalyzeOptions = { src: string; excludes?: string | string[] };

/**
 * Analyzes all TypeScript files in a source directory and returns a parsed
 * {@linkcode CodebaseAnalysis}.
 *
 * Test and spec files are excluded automatically, configured path aliases are
 * resolved, and each entry records its imports, exports, generated text and
 * external dependencies.
 *
 * @param options - The analysis options of type {@linkcode AnalyzeOptions}.
 * @param options.src - The source directory to analyze.
 * @param options.excludes - Optional glob pattern or list of patterns to exclude.
 * @returns The analyzed codebase of type {@linkcode CodebaseAnalysis}.
 */
export const analyze = ({ src, excludes: _excludes }: AnalyzeOptions) => {
  console.log('🔍 Codebase analysis in progress...');
  const excludes = toArray(_excludes);

  // Initialize the ts-morph project
  const project = new Project({
    tsConfigFilePath: join(process.cwd(), 'tsconfig.json'),
  });

  // Add all TypeScript files from the src folder
  const sourceFiles = project.addSourceFilesAtPaths(
    [
      `${src}/**/*.ts`,
      `${src}/**/*.tsx`,

      // #region Exclude test files
      `!${src}/**/*.test.ts`,
      `!${src}/**/*.test.tsx`,
      `!${src}/**/*.spec.ts`,
      `!${src}/**/*.spec.tsx`,
      // #endregion
    ].concat(excludes.map(exclude => `!${exclude}`)),
  );

  const analysis: v.InferInput<typeof CodebaseAnalysisSchema> = {};
  let processedCount = 0;

  for (const sourceFile of sourceFiles) {
    const filePath = sourceFile.getFilePath();
    const relativePath = relative(src, filePath);

    // Generate modified text with JSDoc for exports

    const _text = addJSDocToSourceText(sourceFile);

    // #region Analyze imports and exports
    const imports = analyzeImports(sourceFile);
    const exports = analyzeExports(sourceFile);
    const externalDependencies = getExternalDependencies(imports);
    // #endregion

    // Build imports from fileAnalysis.imports
    const importsStrings = buildImportStrings(imports);

    // Combine imports and content
    const importsSection =
      importsStrings.length > 0 ? importsStrings.join('\n') : '';

    const text =
      importsSection === ''
        ? _text
        : `${importsSection}

${_text}
    `;

    analysis[pathToDotNotation(relativePath)] = {
      relativePath,
      imports,
      exports,
      text,
      externalDependencies,
    };

    processedCount++;

    // #region Display analysis progress in increments of 50
    if (processedCount % 50 === 0) {
      console.log(`📊 Analyzed ${processedCount}/${sourceFiles.length} files...`);
    }
    // #endregion
  }

  console.log(`✅ Analysis completed: ${processedCount} files analyzed`);
  return v.parse(CodebaseAnalysisSchema, analysis);
};
