# @bemedev/codebase

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Node.js](https://img.shields.io/badge/node-%3E%3D24-green.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?logo=typescript&logoColor=white)

A powerful CLI to generate and analyze your TypeScript/JavaScript codebase. This tool
allows partial importing of libraries and generates comprehensive analyses of your
source code.

## 🚀 Main Features

- **📊 Codebase analysis**: Full analysis of imports, exports and dependencies
- **🔧 Automatic generation**: Creates detailed JSON analysis files
- **⚡ Intuitive CLI**: Simple and effective command-line interface
- **📦 Partial import**: Selective import of library parts
- **📥 Dependency management**: Installs declared external dependencies and runs
  scripts when adding files
- **🎯 Flexible exclusion**: Ability to exclude specific files
- **📈 Statistics**: Detailed reports about your codebase
- **🧹 Code pruning**: Automatic removal of unused declarations, empty files, and
  empty folders in target directories

## 📋 Prerequisites

- **Node.js** ≥ 24.0.0
- **pnpm** (recommended), or npm/yarn/bun — `add` detects the project package manager
  from the `packageManager` field or a lockfile

## 🛠️ Installation

### Global installation (recommended)

```bash
pnpm add -g @bemedev/codebase
```

### Local installation

```bash
pnpm add @bemedev/codebase
```

### Development installation

```bash
pnpm add -D @bemedev/codebase
```

## 🎯 Usage

### CLI

#### Generate a codebase analysis

```bash
# Basic analysis - generates a .codebase.json file
codebase

# Specify a custom output file (a .codebase.json suffix is appended when missing)
codebase --output my-analysis

# Exclude specific files or folders (repeat the option for each pattern)
codebase --excludes node_modules --excludes dist --excludes lib

# Use short options
codebase -o my-analysis -x node_modules -x dist
```

#### Available options

- `-o, --output <file>` : Output file (default: `.codebase.json`). A `.codebase.json`
  suffix is appended when the path does not already end with `codebase.json`
- `-x, --excludes <glob>` : Repeatable list of files/folders to exclude

### Programmatic API

#### Analyzing and generating the codebase JSON

```typescript
import { generate, analyze } from '@bemedev/codebase';

// Analyze the codebase
const analysis = analyze({ src: 'src' });

// Generate an analysis file (adds a .codebase.json suffix when missing)
generate({ output: 'my-analysis', excludes: ['node_modules', 'dist'] });
```

#### Managing dependencies programmatically

You can also use the programmatic API to initialize workspace configurations and
selectively add/remove files using their regular slash-separated paths (instead of
dot-parsed notation).

```typescript
import { init, softInit, add, remove, cleanup } from '@bemedev/codebase';

import analysis from './codebase.json';

// Initialize the project workspace
init(analysis.CODEBASE_ANALYSIS, {
  root: 'my-project-src',
  json: '.project-codebase.json',
});

// Rebuild types and imports structure if configuration already exists
softInit(analysis.CODEBASE_ANALYSIS, {
  root: 'my-project-src',
  json: '.project-codebase.json',
});

// Add files dynamically using regular slash-separated paths
add(analysis.CODEBASE_ANALYSIS, '.project-codebase.json', 'nested/Tooltip');

// Remove files dynamically using regular slash-separated paths
remove(analysis.CODEBASE_ANALYSIS, '.project-codebase.json', 'nested/Tooltip');

// Reset target folder files list configuration to an empty array
cleanup.files('.project-codebase.json');

// Delete the generated target directory
cleanup('my-project-src');

// Delete the target directory and remove the configuration JSON file
cleanup.all('my-project-src', '.project-codebase.json');
```

#### External dependencies and scripts

Each file in `CODEBASE_ANALYSIS` can optionally declare `externalDependencies` (npm
packages that must be added to the consuming project) and `scripts` (commands to run
before the files are created). When `add` selects files, it computes the union of
their `externalDependencies` and `scripts`, installs the dependencies using the
project's package manager (`pnpm`, `npm`, `yarn` or `bun`), runs the scripts, and
only then writes the files. If an installation or a script fails, no file is written
and `add` returns `false`.

The package manager is detected from the `packageManager` field of `package.json`,
then from a lockfile (`pnpm-lock.yaml`, `yarn.lock`, `bun.lock`/`bun.lockb`,
`package-lock.json` or `npm-shrinkwrap.json`), and defaults to `npm`.

```json
{
  "CODEBASE_ANALYSIS": {
    "components/Tooltip": {
      "relativePath": "components/Tooltip.ts",
      "imports": [],
      "externalDependencies": ["@floating-ui/react"],
      "scripts": ["codegen:tooltip"],
      "text": "..."
    }
  }
}
```

A script that matches a key of the `scripts` field in `package.json` is run through
the package manager (`<pm> run <script>`). Any other value is executed as a raw shell
command.

#### Pruning unused code programmatically

You can use the `lift` function to prune unused declarations (references, types,
variables, classes, functions, or enums) and clean up imports within a target folder,
automatically deleting files and folders that become empty.

```typescript
import { lift, LiftOutput } from '@bemedev/codebase';
import { Project } from 'ts-morph';

import analysis from './codebase.json';

// Prune unused code and perform tree shaking using the codebase configuration path and optional exceptions
// It returns a detailed report of deleted elements
const result: LiftOutput = lift(
  analysis.CODEBASE_ANALYSIS,
  '.project-codebase.json',
  'exceptionVar1',
  'exceptionVar2',
);

/*
result is of type:
{
  tokens: string[];      // Names of deleted unused tokens
  imports: string[];     // Text of removed imports
  files: string[];       // Paths of deleted empty files
  directories: string[]; // Paths of deleted empty directories
}
*/

// Optionally pass an existing ts-morph Project instance to reuse
const project = new Project({ tsConfigFilePath: 'tsconfig.json' });
const result2 = lift(
  analysis.CODEBASE_ANALYSIS,
  '.project-codebase.json',
  'exceptionVar1',
  project,
);
```

#### Helper utilities

You can also use helper utilities exported from the library:

```typescript
import { hasNoDeclarations } from '@bemedev/codebase';
import { Project } from 'ts-morph';

const project = new Project();
const sf = project.createSourceFile('test.ts', 'export const a = 1;');

// Check if a source file contains no declarations (types, variables, classes, functions, enums, interfaces, namespaces)
// Also considers files with live re-exports as non-empty
console.log(hasNoDeclarations(sf)); // false
```

## 📊 Output format

The generated JSON file contains:

```json
{
  "STATS": { "files": 42, "imports": 156, "exports": 89 },
  "CODEBASE_ANALYSIS": {
    "index": {
      "imports": [
        {
          "moduleSpecifier": "./functions",
          "kind": "side-effect",
          "isTypeOnly": false
        }
      ],
      "relativePath": "index.ts",
      "text": "export * from './functions';"
    }
  }
}
```

`CODEBASE_ANALYSIS` is keyed by paths relative to `src/` with the `.ts`/`.tsx`
extension removed (for example `functions/add`).

## 🏗️ Project structure

```
src/
├── cli/              # CLI interface
├── functions/        # Core functions
│   ├── add.ts        # Add files, install dependencies and run scripts
│   ├── cleanup.ts    # Cleanup helpers
│   ├── generate.ts   # Generate analysis
│   ├── init.ts       # Initialization
│   ├── install.ts    # Package manager detection, install and script runners
│   ├── lift/         # Code pruning/tree shaking
│   ├── remove.ts     # Removal
│   └── softInit.ts   # Soft initialization helper
├── analyse.ts        # Analysis engine
├── analyse.utils.ts  # Analysis helpers and JSDoc generation
├── exports.ts        # Export analysis
├── helpers.ts        # Shared helpers
├── imports.ts        # Import analysis
├── schemas.ts        # Valibot schemas and inferred types
├── types.ts          # TypeScript definitions
└── constants.ts      # Global constants
```

## 🧪 Development scripts

```bash
# Run the test suite (builds the package first through `pretest`)
pnpm test

# Build the package
vp run pack

# Format the source
vp fmt

# Run the tests in watch mode
pnpm test:watch
```

## 🎨 Examples

### Analyze a React project

```bash
codebase -o react-analysis -x node_modules -x public -x build
```

### Analyze a Node.js project

```bash
codebase -o backend-analysis -x node_modules -x dist -x coverage
```

### Integrate into an NPM script

```json
{
  "scripts": {
    "analyze": "codebase -o analysis/codebase.json",
    "analyze:clean": "codebase -o analysis/clean -x node_modules -x dist -x lib -x build"
  }
}
```

## 🤝 Contribution

Contributions are welcome! How to contribute:

1. Fork the project
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

### Contribution guidelines

- Follow commit conventions
  ([Conventional Commits](https://www.conventionalcommits.org/))
- Add tests for new features
- Update documentation when necessary
- Respect existing code style

## 🐛 Report a bug

If you find a bug, please [open an issue](https://github.com/chlbri/codebase/issues)
with:

- A clear description of the problem
- Steps to reproduce the bug
- Your environment (OS, Node.js version, etc.)
- Error logs if available

## License ([_MIT_](LICENSE))

<br/>

## [CHANGELOG](CHANGELOG.md)

<br/>

## Author

[chlbri](bri_lvi@icloud.com), my [github](https://github.com/chlbri?tab=repositories)

[<svg width="98" height="96" xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" clip-rule="evenodd" d="M48.854 0C21.839 0 0 22 0 49.217c0 21.756 13.993 40.172 33.405 46.69 2.427.49 3.316-1.059 3.316-2.362 0-1.141-.08-5.052-.08-9.127-13.59 2.934-16.42-5.867-16.42-5.867-2.184-5.704-5.42-7.17-5.42-7.17-4.448-3.015.324-3.015.324-3.015 4.934.326 7.523 5.052 7.523 5.052 4.367 7.496 11.404 5.378 14.235 4.074.404-3.178 1.699-5.378 3.074-6.6-10.839-1.141-22.243-5.378-22.243-24.283 0-5.378 1.94-9.778 5.014-13.2-.485-1.222-2.184-6.275.486-13.038 0 0 4.125-1.304 13.426 5.052a46.97 46.97 0 0 1 12.214-1.63c4.125 0 8.33.571 12.213 1.63 9.302-6.356 13.427-5.052 13.427-5.052 2.67 6.763.97 11.816.485 13.038 3.155 3.422 5.015 7.822 5.015 13.2 0 18.905-11.404 23.06-22.324 24.283 1.78 1.548 3.316 4.481 3.316 9.126 0 6.6-.08 11.897-.08 13.526 0 1.304.89 2.853 3.316 2.364 19.412-6.52 33.405-24.935 33.405-46.691C97.707 22 75.788 0 48.854 0z" fill="#24292f"/></svg>](https://github.com/chlbri?tab=repositories)

<br/>

## Links

- [Documentation](https://github.com/chlbri/codebase)
