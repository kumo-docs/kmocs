/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {
  mergeWithCustomize,
  customizeArray,
  customizeObject,
} from 'webpack-merge';
import {
  getCurrentBundler,
  createJsLoaderFactory,
  createStyleLoadersFactory,
} from '@kumodocs/bundler';
import type {Configuration, RuleSetRule} from 'webpack';
import type {
  Plugin,
  PostCssOptions,
  ConfigureWebpackUtils,
  LoadedPlugin,
} from '@kumodocs/types';

/**
 * Creates convenient utils to inject into the configureWebpack() lifecycle
 * @param siteDir the site directory
 * @param siteConfig the Kumodocs config
 */
export async function createConfigureWebpackUtils({
  siteDir,
  siteConfig,
}: {
  siteDir: string;
  siteConfig: Parameters<typeof createJsLoaderFactory>[0]['siteConfig'] &
    Parameters<typeof getCurrentBundler>[0]['siteConfig'];
}): Promise<ConfigureWebpackUtils> {
  const currentBundler = await getCurrentBundler({siteConfig});
  const getStyleLoaders = await createStyleLoadersFactory({currentBundler});
  const getJSLoader = await createJsLoaderFactory({siteDir, siteConfig});
  return {
    currentBundler,
    getStyleLoaders,
    getJSLoader,
  };
}

/**
 * Helper function to modify webpack config
 * @param configureWebpack a webpack config or a function to modify config
 * @param config initial webpack config
 * @param isServer indicates if this is a server webpack configuration
 * @param utils the <code>ConfigureWebpackUtils</code> utils to inject into the configureWebpack() lifecycle
 * @param content content loaded by the plugin
 * @returns final/ modified webpack config
 */
export function applyConfigureWebpack({
  configureWebpack,
  config,
  isServer,
  configureWebpackUtils,
  content,
}: {
  configureWebpack: NonNullable<Plugin['configureWebpack']>;
  config: Configuration;
  isServer: boolean;
  configureWebpackUtils: ConfigureWebpackUtils;
  content: unknown;
}): Configuration {
  if (typeof configureWebpack === 'function') {
    const {mergeStrategy, ...res} =
      configureWebpack(config, isServer, configureWebpackUtils, content) ?? {};
    const customizeRules = mergeStrategy ?? {};
    const mergedConfig = mergeWithCustomize({
      customizeArray: customizeArray(customizeRules),
      customizeObject: customizeObject(customizeRules),
    })(config, res);
    return composeDevServerSetupMiddlewares({
      previousConfig: config,
      nextConfig: res,
      mergedConfig,
    });
  }
  return config;
}

type SetupMiddlewares = (
  middlewares: unknown[],
  devServer: unknown,
) => unknown[] | void;

type ConfigWithDevServer = Configuration & {
  devServer?: {
    setupMiddlewares?: SetupMiddlewares;
  };
};

function getSetupMiddlewares(
  config: Configuration,
): SetupMiddlewares | undefined {
  return (config as ConfigWithDevServer).devServer?.setupMiddlewares;
}

function composeSetupMiddlewares(
  previous: SetupMiddlewares | undefined,
  next: SetupMiddlewares | undefined,
): SetupMiddlewares | undefined {
  if (!previous) {
    return next;
  }
  if (!next) {
    return previous;
  }
  return (middlewares, devServer) => {
    const afterPrevious = previous(middlewares, devServer) ?? middlewares;
    return next(afterPrevious, devServer) ?? afterPrevious;
  };
}

function composeDevServerSetupMiddlewares({
  previousConfig,
  nextConfig,
  mergedConfig,
}: {
  previousConfig: Configuration;
  nextConfig: Configuration;
  mergedConfig: Configuration;
}): Configuration {
  const composedSetupMiddlewares = composeSetupMiddlewares(
    getSetupMiddlewares(previousConfig),
    getSetupMiddlewares(nextConfig),
  );
  if (!composedSetupMiddlewares) {
    return mergedConfig;
  }
  const mergedConfigWithDevServer = mergedConfig as ConfigWithDevServer;
  return {
    ...mergedConfigWithDevServer,
    devServer: {
      ...mergedConfigWithDevServer.devServer,
      setupMiddlewares: composedSetupMiddlewares,
    },
  } as Configuration;
}

export function applyConfigurePostCss(
  configurePostCss: NonNullable<Plugin['configurePostCss']>,
  config: Configuration,
): Configuration {
  type LocalPostCSSLoader = object & {
    options: {postcssOptions: PostCssOptions};
  };

  // Not ideal heuristic but good enough for our use-case?
  function isPostCssLoader(loader: unknown): loader is LocalPostCSSLoader {
    return !!(loader as LocalPostCSSLoader)?.options?.postcssOptions;
  }

  // Does not handle all edge cases, but good enough for now
  function overridePostCssOptions(entry: RuleSetRule) {
    if (isPostCssLoader(entry)) {
      entry.options.postcssOptions = configurePostCss(
        entry.options.postcssOptions,
      );
    } else if (Array.isArray(entry.oneOf)) {
      entry.oneOf.forEach((r) => {
        if (r) {
          overridePostCssOptions(r);
        }
      });
    } else if (Array.isArray(entry.use)) {
      entry.use
        .filter((u) => typeof u === 'object')
        .forEach((rule) => overridePostCssOptions(rule as RuleSetRule));
    }
  }

  config.module?.rules?.forEach((rule) =>
    overridePostCssOptions(rule as RuleSetRule),
  );

  return config;
}

// Plugin Lifecycle - configurePostCss()
function executePluginsConfigurePostCss({
  plugins,
  config,
}: {
  plugins: LoadedPlugin[];
  config: Configuration;
}): Configuration {
  let resultConfig = config;
  plugins.forEach((plugin) => {
    const {configurePostCss} = plugin;
    if (configurePostCss) {
      resultConfig = applyConfigurePostCss(
        configurePostCss.bind(plugin),
        resultConfig,
      );
    }
  });
  return resultConfig;
}

// Plugin Lifecycle - configureWebpack()
export function executePluginsConfigureWebpack({
  plugins,
  config: configInput,
  isServer,
  configureWebpackUtils,
}: {
  plugins: LoadedPlugin[];
  config: Configuration;
  isServer: boolean;
  configureWebpackUtils: ConfigureWebpackUtils;
}): Configuration {
  let config = configInput;

  // Step1 - Configure Webpack
  plugins.forEach((plugin) => {
    const {configureWebpack} = plugin;
    if (configureWebpack) {
      config = applyConfigureWebpack({
        configureWebpack: configureWebpack.bind(plugin), // The plugin lifecycle may reference `this`.
        config,
        isServer,
        configureWebpackUtils,
        content: plugin.content,
      });
    }
  });

  // Step2 - For client code, configure PostCSS
  // The order matters! We want to configure PostCSS on loaders
  // that were potentially added by configureWebpack
  // See https://github.com/kumo-docs/kumodocs/issues/10106
  // Note: it's useless to configure postCSS for the server
  if (!isServer) {
    config = executePluginsConfigurePostCss({
      plugins,
      config,
    });
  }

  return config;
}
