import { env } from "./env";

/** Google sign-in is enabled only when BOTH the client id and secret are set. */
export const googleEnabled = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
export const googleRedirectUri = () => `${env.siteUrl}/api/auth/google/callback`;

// Provider endpoints. Overridable ONLY outside production (used by the automated tests with a fake provider).
const real = { auth: "https://accounts.google.com/o/oauth2/v2/auth", token: "https://oauth2.googleapis.com/token" };
export const googleEndpoints = () => env.appEnv === "production"
  ? real
  : { auth: process.env.GOOGLE_OAUTH_AUTH_URL || real.auth, token: process.env.GOOGLE_OAUTH_TOKEN_URL || real.token };
