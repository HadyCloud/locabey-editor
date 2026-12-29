import type { BrowserRun, D1Database } from "@cloudflare/workers-types";

declare global {
  interface CloudflareEnv {
    DB: D1Database;
    /** Cloudflare's own browser, which makes the PDF of the menu. */
    BROWSER: BrowserRun;
    /** Base64, 32 bytes. Encrypts the private key of the GitHub App. */
    ENCRYPTION_KEY?: string;
    /** Long random string. Keys the HMAC of session and access link tokens. */
    SESSION_SECRET?: string;
    /** One-time code that unlocks /setup (creation of the first admin). */
    SETUP_TOKEN?: string;
    /** End-to-end tests only: a fake GitHub, for the API and for the page that creates the GitHub App. */
    GITHUB_API_URL?: string;
    GITHUB_WEB_URL?: string;
  }
}
