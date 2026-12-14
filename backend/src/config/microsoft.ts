import { ConfidentialClientApplication, Configuration } from '@azure/msal-node';
import { env } from './env';

export const MICROSOFT_SCOPES = ['openid', 'profile', 'email', 'User.Read'];

export function isMicrosoftConfigured(): boolean {
  return Boolean(
    env.MICROSOFT_CLIENT_ID &&
      env.MICROSOFT_CLIENT_SECRET &&
      !env.MICROSOFT_CLIENT_ID.startsWith('your-') &&
      !env.MICROSOFT_CLIENT_SECRET.startsWith('your-'),
  );
}

let msalClient: ConfidentialClientApplication | null = null;

export function getMsalClient(): ConfidentialClientApplication {
  if (!isMicrosoftConfigured()) {
    throw new Error('Microsoft Entra ID is not configured in environment variables');
  }

  if (!msalClient) {
    const config: Configuration = {
      auth: {
        clientId: env.MICROSOFT_CLIENT_ID,
        authority: `https://login.microsoftonline.com/${env.MICROSOFT_TENANT_ID}`,
        clientSecret: env.MICROSOFT_CLIENT_SECRET,
      },
    };
    msalClient = new ConfidentialClientApplication(config);
  }

  return msalClient;
}
