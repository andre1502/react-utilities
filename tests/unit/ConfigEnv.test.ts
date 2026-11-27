import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadEnv } from 'vite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { transformConfig } from '../../src/Config/Config';

// transformConfig writes a .env file; Vite's loadEnv (dotenv) must read every value back exactly as it was.
const dirs: string[] = [];
// outputToFile writes asynchronously: wait until the file is there and complete.
const writeEnv = async (data: Record<string, string>): Promise<string> => {
  const dir = mkdtempSync(join(tmpdir(), 'ru-env-'));
  dirs.push(dir);
  transformConfig(data, 'dev', 'VITE_', {
    folder: dir,
    filename: '.env.test',
    isFilenameLowercase: false,
    exportAs: 'env',
  });
  const file = join(dir, '.env.test');
  await vi.waitFor(() => {
    if (!existsSync(file) || !readFileSync(file, 'utf-8').endsWith('\n'))
      throw new Error('not written yet');
  });
  return dir;
};

describe('transformConfig .env output', () => {
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });

  it('reads back values with quotes, backslashes and literal \\n unchanged', async () => {
    const values = {
      PLAIN: 'plain value',
      DOUBLE: 'has "double" quotes',
      JSON: '{"dev":"0","prd":"1440"}',
      BACKSLASH: 'C:\\path\\to',
      LITERAL_N: 'not a\\nnew line',
      BOTH: `has "double" and 'single'`,
    };
    const dir = await writeEnv(values);
    const env = loadEnv('test', dir, '');

    for (const [key, value] of Object.entries(values)) {
      expect(env[`VITE_${key}`]).toBe(value);
    }
  });

  it('keeps plain values in double quotes, as before', async () => {
    const dir = await writeEnv({ NAME: 'plain value' });

    expect(readFileSync(join(dir, '.env.test'), 'utf-8')).toContain(
      'VITE_NAME="plain value"',
    );
  });

  it('removes line breaks from a value', async () => {
    const dir = await writeEnv({ MULTI: 'line one\nline two' });

    expect(loadEnv('test', dir, '').VITE_MULTI).toBe('line oneline two');
  });

  it('refuses a value holding all three quote characters', async () => {
    await expect(writeEnv({ BAD: `" ' \`` })).rejects.toThrow(/BAD/);
  });
});
