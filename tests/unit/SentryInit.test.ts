import { beforeEach, describe, expect, it, vi } from 'vitest';

// Sentry itself is replaced: the test checks only what the library hands to Sentry.init.
const init = vi.fn();
vi.mock('@sentry/react', () => ({
  init: (options: unknown) => init(options),
  httpClientIntegration: vi.fn(() => ({ name: 'HttpClient' })),
  captureConsoleIntegration: vi.fn(() => ({ name: 'CaptureConsole' })),
}));

const { initSentry } = await import('../../src/Sentry/React');

const base = {
  env: 'dev',
  dsn: 'https://public@example.invalid/1',
  debug: false,
  release: 'test',
};

describe('initSentry data collection', () => {
  beforeEach(() => init.mockClear());

  it('collects no personal data by default', () => {
    initSentry({ ...base });
    const options = init.mock.calls[0][0];

    expect(options.dataCollection).toEqual({
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    });
    expect(options.sendDefaultPii).toBe(false);
  });

  it('collects personal data when sendDefaultPii is true', () => {
    initSentry({ ...base, sendDefaultPii: true });
    const options = init.mock.calls[0][0];

    expect(options.dataCollection).toEqual({
      userInfo: true,
      cookies: true,
      httpHeaders: true,
      urlQueryParams: true,
    });
    expect(options.sendDefaultPii).toBe(true);
  });

  it('uses a dataCollection given by the caller as it is', () => {
    const dataCollection = { userInfo: false, cookies: { deny: ['session'] } };
    initSentry({ ...base, dataCollection });

    expect(init.mock.calls[0][0].dataCollection).toEqual(dataCollection);
  });

  it('keeps the other options', () => {
    initSentry({ ...base });
    const options = init.mock.calls[0][0];

    expect(options.dsn).toBe(base.dsn);
    expect(options.environment).toBe('dev');
    expect(typeof options.beforeSend).toBe('function');
  });
});
