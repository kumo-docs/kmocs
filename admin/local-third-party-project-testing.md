Sometimes you want to test the latest version of Kumodocs on a third-party project via `npm` or `yarn` without having to publish it to npm itself. For example, you may want to use the latest code in `main`.

> If you want to use Kumodocs to test Kumodocs, see the [testing changes on Kumodocs itself doc](./testing-changes-on-Kumodocs-itself.md)

There are two reasonable ways to use a local version of the Kumodocs npm package to test changes you make to the Kumodocs core on a third-party project.

## Install from a local Kumodocs repo

### Install in an existing project

Let's say you have an existing project with this snippet inside package.json:

```json
{
  "dependencies": {
    "@kumodocs/core": "^2.0.0-beta.8",
    "@kumodocs/preset-classic": "^2.0.0-beta.8"
  }
}
```

Now, you have made changes to @kumodocs/core (this lives in packages/kumodocs) and would like to test the changes. In the local kumodocs repo, run `pnpm install`. This will also build the local kumodocs packages and install them within the repo itself:

```sh
cd /path/to/local/kumodocs
# can use pnpm build:packages if dependencies have not been modified
pnpm install
```

In the existing project, add the local package:

```sh
cd /path/to/existing/project
# this can be an absolute or relative path
yarn add @kumodocs/core@../../local/kumodocs/packages/kumodocs
```

Check package.json again and you will find this:

```json
{
  "dependencies": {
    "@kumodocs/core": "../../local/kumodocs/packages/kumodocs",
    "@kumodocs/preset-classic": "^2.0.0-beta.8"
  }
}
```

If you make further changes to the local kumodocs repo, run `yarn install` inside the existing project so that the changes will be applied.

Note that:

- The format is `scoped-package-name@local/path/to/specific/package/directory`.
- The last component of the supplied path cannot be a symbolic link, it has to be the package directory itself.
- If you supplied the wrong directory name, `yarn add` may not complain, but `yarn build` and `yarn start` will fail. To avoid this, check `package.json` inside the package directory to make sure you have the correct path.
- These commands don't work:
  ```
  yarn add @kumodocs/core@../../local/kumodocs/node_modules/@kumodocs/core
  yarn add file:../../local/kumodocs/packages/kumodocs
  yarn add link:../../local/kumodocs/packages/kumodocs
  yarn add ../../local/kumodocs/node_modules/@kumodocs/core
  yarn add ../../local/kumodocs/packages/kumodocs
  ```
- You cannot use `npm install` instead of `yarn add` for this purpose.
- `yarn link` is very likely to fail with react, unless you also manually link react. See https://github.com/facebook/react/issues/14257.

## Use Verdaccio

Verdaccio is a good local npm server that you can use to test your packages.

We have a script `test:build:website` that starts a docker with verdaccio, publishes the packages, and initializes a new website in the parent directory. Alternatively, to install a package in the existing project, after you have started the verdaccio service, run

```bash
pnpm_config_registry="http://localhost:4873" pnpm install @kumodocs/core@"2.0.0-beta.8.NEW" # The version should be the latest
```

You can refer to [the implementation](./scripts/test-release.sh) for more details.

If you don't have docker, you can still invoke the CLI manually to start the service.

```bash
npx verdaccio --listen 4873 --config admin/verdaccio.yaml
```
