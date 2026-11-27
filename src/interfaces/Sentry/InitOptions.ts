import { StringRegexArr } from '../../types/Sentry/OptionType';

export interface HttpClientIntegrationOptions {
  failedRequestStatusCodes: ([number, number] | number)[];
  failedRequestTargets: StringRegexArr;
}

export interface CaptureConsoleIntegrationOptions {
  levels: string[];
}

export interface InitOptions {
  env: string;
  dsn: string;
  debug: boolean;
  release: string;
  requiredEnvForSendToSentry?: string[];
  ignoreErrorsOptions?: StringRegexArr;
  httpClientIntegrationOptions?: HttpClientIntegrationOptions;
  captureConsoleIntegrationOptions?: CaptureConsoleIntegrationOptions;
  /** Collect personal data (user info, cookies, headers, bodies, URL query values). Default false. */
  sendDefaultPii?: boolean;
  /** Sentry 11's dataCollection, used as it is instead of the one sendDefaultPii gives (React only). */
  dataCollection?: Record<string, unknown>;
  attachScreenshot?: boolean;
  beforeSend?: (event: any, hint: any) => any;
  options?: any;
}
