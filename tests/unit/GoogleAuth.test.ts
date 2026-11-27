import { GoogleAuth, OAuth2Client } from 'google-auth-library';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { authorizeServiceAccount } from '../../src/Config/GoogleAuth';

// A made-up value: no real token is used in tests.
const TOKEN = 'test-access-token-not-real';

const authorizationOf = async (
  client: OAuth2Client,
): Promise<string | null> => {
  const headers: any = await client.getRequestHeaders(
    'https://sheets.googleapis.com/v4/spreadsheets/x',
  );
  return typeof headers?.get === 'function'
    ? headers.get('authorization')
    : (headers?.Authorization ?? null);
};

describe('authorizeServiceAccount', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('uses GOOGLE_SHEETS_ACCESS_TOKEN as a bearer token when it is set', async () => {
    vi.stubEnv('GOOGLE_SHEETS_ACCESS_TOKEN', TOKEN);
    const auth = authorizeServiceAccount();

    expect(auth).toBeInstanceOf(OAuth2Client);
    expect(await authorizationOf(auth as OAuth2Client)).toBe(`Bearer ${TOKEN}`);
  });

  it('falls back to the service account (GoogleAuth) when the variable is not set', () => {
    vi.stubEnv('GOOGLE_SHEETS_ACCESS_TOKEN', undefined as unknown as string);
    const auth = authorizeServiceAccount();

    expect(auth).toBeInstanceOf(GoogleAuth);
    expect(auth).not.toBeInstanceOf(OAuth2Client);
  });

  it('treats an empty variable as not set', () => {
    vi.stubEnv('GOOGLE_SHEETS_ACCESS_TOKEN', '');
    const auth = authorizeServiceAccount();

    expect(auth).toBeInstanceOf(GoogleAuth);
  });

  it('asks for read-only Sheets access when it uses the service account', () => {
    vi.stubEnv('GOOGLE_SHEETS_ACCESS_TOKEN', '');
    const auth = authorizeServiceAccount() as GoogleAuth;

    expect((auth as any).scopes ?? (auth as any).jsonContent?.scopes).toEqual([
      'https://www.googleapis.com/auth/spreadsheets.readonly',
    ]);
  });
});
