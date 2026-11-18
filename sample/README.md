## Sample

The sample project contains JamnJPSApp extension examples.

### TypeScript web resources

`dbconnections-extension` uses the optional web development of the extension parent: the sources are in `dbconnections-extension/src/main/web/`. Shared tooling and TypeScript configuration are in this folder:

- `package.json` provides the shared toolchain. The root `tsconfig.json` provides compiler defaults, standard aliases and web-app declarations for the runtime targeted by all these extensions. It also lists extension projects for solution builds.
- `.web-app-types` is populated from the web-app types ZIP during an extension Maven build and is shared by all extensions.
- Each extension's `tsconfig.json` extends `../tsconfig.json` and supplies its own source and output folders. TypeScript does not inherit the root's project references through `extends`, so this does not create a circular reference.

An extension can override the inherited standard compiler settings when needed. See [extension-parent/README.md](../extension-parent/README.md).
