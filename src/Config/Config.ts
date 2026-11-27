import { copyFile, existsSync } from 'fs';
import { isNull } from 'lodash-es';
import { EnvironmentEnum } from '../enums/EnvironmentEnum';
import { EntryOptions } from '../interfaces/Config/EntryOptions';
import { OutputMap } from '../interfaces/Config/OutputMap';
import { OutputOptions } from '../interfaces/Config/OutputOptions';
import { isHiddenKey } from '../utils';
import { outputToFile } from './Output';

/**
 * Process config data
 *
 * @param {any[][]} rows
 * @return {OutputMap}
 */
const processConfig = (rows: any[][]): OutputMap => {
  let versionConfig: OutputMap = {};

  let params = rows[0].map((key) => {
    return key;
  });

  rows.forEach((row: string[], index: number) => {
    if (index === 0) {
      return;
    }

    versionConfig = processRow(row, params, versionConfig);
  });

  return versionConfig;
};

/**
 * Process config item
 *
 * @param {string[]} data
 * @param {string[]} params
 * @param {OutputMap} versionConfig
 * @return {OutputMap}
 */
const processRow = (
  data: string[],
  params: string[],
  versionConfig: OutputMap,
): OutputMap => {
  const versionName = data[0];
  versionConfig[versionName] = {};

  params.forEach((paramsName, index) => {
    if (index === 0 || data[index] === undefined || data[index] === '') {
      return;
    }

    versionConfig[versionName][paramsName] = paramsTypeHandler(data[index]);
  });

  return versionConfig;
};

/**
 * Check is JSON value
 *
 * @param {string} str
 * @return {boolean}
 */
const isJsonString = (str: string): boolean => {
  try {
    JSON.parse(str);
  } catch (e) {
    return false;
  }

  return true;
};

/**
 * Handling config value type
 *
 * @param {string} params
 * @return {any}
 */
const paramsTypeHandler = (params: string): any => {
  const booleanText = ['TRUE', 'FALSE'];

  if (booleanText.includes(params.toUpperCase())) {
    return params === 'TRUE';
  }

  if (isJsonString(params)) {
    return JSON.parse(params);
  }

  return params;
};

/**
 * Export config data into js file
 *
 * @param {OutputMap} data
 * @param {OutputOptions} options
 * @return {void}
 */
const exportConfig = (data: OutputMap, options: OutputOptions): void => {
  const config = {
    params: data,
  };

  let content = '';

  switch (options.exportAs) {
    case 'ts':
      content = 'export default ' + JSON.stringify(config, null, 2);
      options.filename = `${options.filename}.ts`;
      break;
    case 'json':
      content = JSON.stringify(config, null, 2);
      options.filename = `${options.filename}.json`;
      break;
    case 'js':
      content = `module.exports = ${JSON.stringify(config, null, 2)}`;
      options.filename = `${options.filename}.js`;
      break;
    default:
      throw new Error(`exportAs ${options.exportAs} not supported.`);
  }

  outputToFile(content, options);
};

/**
 * Handling env map value
 *
 * @param {string} env
 * @return {string}
 */
const envMap = (env: string): string => {
  let result;

  switch (env) {
    case 'dev':
    case 'develop':
    case 'development':
      result = EnvironmentEnum.DEV;
      break;
    case 'stg':
    case 'stag':
    case 'staging':
      result = EnvironmentEnum.STAGING;
      break;
    case 'prd':
    case 'prod':
    case 'production':
      result = EnvironmentEnum.PRODUCTION;
      break;
    default:
      result = env;
  }

  return result;
};

/**
 * Quote a value for a .env file as dotenv (Vite's loadEnv) reads it back unchanged. dotenv has no escape sequences
 * (a \" ends a double-quoted value, a \n inside double quotes becomes a new line), so the value is wrapped in a
 * quote character it does not contain: double quotes for plain values (as before), single quotes when it holds a
 * double quote or a backslash, backticks when it also holds a single quote.
 *
 * @param {string} key
 * @param {string} value
 * @return {string}
 */
const quoteEnvValue = (key: string, value: string): string => {
  if (!/["\\]/.test(value)) {
    return `"${value}"`;
  }

  if (!value.includes("'")) {
    return `'${value}'`;
  }

  if (!value.includes('`')) {
    return `\`${value}\``;
  }

  throw new Error(
    `${key}: a .env value cannot hold ", ' and \` together (dotenv has no escapes)`,
  );
};

/**
 * Mapping content to exportAs value
 *
 * @param {string} key
 * @param {any} value
 * @param {string} exportAs
 * @return {string}
 */
const contentMap = (key: string, value: any, exportAs: string): string => {
  let content = '';

  switch (exportAs) {
    case 'ts':
      if (isNull(value)) {
        content += `export const ${key}: string | null = null;\n`;
      } else if (typeof value === 'boolean') {
        content += `export const ${key}: boolean = ${value};\n`;
      } else {
        content += `export const ${key} = ${JSON.stringify(String(value))};\n`;
      }
      break;
    case 'js':
      content += `export const ${key} = ${JSON.stringify(String(value))};\n`;
      break;
    case 'env':
      content += `${key}=${quoteEnvValue(key, String(value).replace(/[\r\n]/g, ''))}\n`;
      break;
    default:
      throw new Error(`exportAs ${exportAs} not supported.`);
  }

  return content;
};

/**
 * Transform config
 *
 * @param {OutputMap} data
 * @param {string} env
 * @param {string} configKeyPrefix
 * @param {OutputOptions} options
 * @return {void}
 */
const transformConfig = (
  data: OutputMap,
  env: string,
  configKeyPrefix: string,
  options: OutputOptions,
): void => {
  const envKey = configKeyPrefix ? `${configKeyPrefix}ENV` : 'ENV';

  let content = contentMap(envKey, envMap(env), options.exportAs!);

  Object.keys(data).forEach((key) => {
    const newConfigKey =
      configKeyPrefix && !isHiddenKey(key) ? `${configKeyPrefix}${key}` : key;

    if (key === 'BASE_PROJECT' || key === '__BASE_PROJECT') {
      const extensionFile = [
        `.${data[key]}.js`,
        `.${data[key]}.jsx`,
        `.${data[key]}.ts`,
        `.${data[key]}.tsx`,
        `.${data[key]}.css`,
        `.${data[key]}.json`,
        `.${data[key]}.scss`,
      ];

      content += contentMap(
        newConfigKey,
        extensionFile.join(','),
        options.exportAs!,
      );

      return;
    }

    if (key === 'SITEMAP' || key === '__SITEMAP') {
      content += contentMap(
        newConfigKey,
        JSON.stringify(data[key]),
        options.exportAs!,
      );

      return;
    }

    if (Array.isArray(data[key])) {
      content += contentMap(
        newConfigKey,
        data[key].join(','),
        options.exportAs!,
      );

      return;
    }

    if (typeof data[key] === 'object') {
      if (data[key].hasOwnProperty(env)) {
        content += contentMap(newConfigKey, data[key][env], options.exportAs!);
      } else {
        content += contentMap(
          newConfigKey,
          JSON.stringify(data[key]),
          options.exportAs!,
        );
      }

      return;
    }

    content += contentMap(newConfigKey, data[key], options.exportAs!);
  });

  outputToFile(content, options);
};

/**
 * Change Entry index.html file
 * Format entry file should be index[.{version}][.{env}].html
 *
 * @param {string} version
 * @param {string} env
 * @param {EntryOptions} options
 * @return {void}
 */
const changeEntry = (
  version: string,
  env: string,
  options: EntryOptions,
): void => {
  const newPath = 'index.html';
  let oldPath = `index`;

  if (!options.excludeVersion?.includes(version)) {
    oldPath = `${oldPath}.${version}`;
  }

  if (!options.excludeEnv?.includes(env)) {
    oldPath = `${oldPath}.${env}`;
  }

  oldPath = `${oldPath}.html`;

  if (oldPath !== newPath && existsSync(oldPath)) {
    copyFile(oldPath, newPath, (err) => {
      if (err) {
        console.error(err);
        return;
      }

      console.log(
        `File copied from '${oldPath}' to '${newPath}' successfully!`,
      );
    });

    return;
  }

  console.log('use current index.html');
};

export { changeEntry, exportConfig, processConfig, transformConfig };
