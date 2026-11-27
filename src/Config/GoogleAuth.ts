import { existsSync } from 'fs';
import { GoogleAuth, OAuth2Client } from 'google-auth-library';
import { JSONClient } from 'google-auth-library/build/src/auth/googleauth';
import { google } from 'googleapis';
import * as path from 'path';
import * as process from 'process';

const SCOPES = ['https://www.googleapis.com/auth/spreadsheets.readonly'];
const GOOGLE_APPLICATION_CREDENTIALS_PATH = path.join(
  process.cwd(),
  '/google_application_credentials.json',
);
// A ready-made access token (scope spreadsheets.readonly) used instead of the key file, where the key must not be,
// such as a sandbox whose proxy puts the real token into the request.
const ACCESS_TOKEN_ENV = 'GOOGLE_SHEETS_ACCESS_TOKEN';

type SheetsAuth = GoogleAuth<JSONClient> | OAuth2Client;

/**
 * Authenticate using google console service account, or with the access
 * token in GOOGLE_SHEETS_ACCESS_TOKEN when it is set.
 * @return {SheetsAuth}
 */
const authorizeServiceAccount = (): SheetsAuth => {
  const accessToken = process.env[ACCESS_TOKEN_ENV];

  if (accessToken) {
    const client = new OAuth2Client();
    client.setCredentials({ access_token: accessToken });
    return client;
  }

  const isExist = existsSync(GOOGLE_APPLICATION_CREDENTIALS_PATH);

  const options: any = {
    scopes: SCOPES,
  };

  if (isExist) {
    options.keyFile = GOOGLE_APPLICATION_CREDENTIALS_PATH;
  }

  return new GoogleAuth(options);
};

/**
 * @param {SheetsAuth} auth The authenticated Google OAuth client.
 * @param {string} spreadsheetId
 * @param {string} spreadsheetTab
 * @return {Promise<any[][] | null | undefined>}
 */
const fetchGoogleSheet = async (
  auth: SheetsAuth,
  spreadsheetId: string,
  spreadsheetTab: string,
): Promise<any[][] | null | undefined> => {
  const sheets = google.sheets({ version: 'v4', auth: auth as any });

  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: spreadsheetId,
    range: spreadsheetTab,
    majorDimension: 'COLUMNS',
  });

  return res.data.values;
};

export { authorizeServiceAccount, fetchGoogleSheet };
export type { SheetsAuth };
