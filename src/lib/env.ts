import type { D1Database } from "@cloudflare/workers-types";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export const env = (): CloudflareEnv => getCloudflareContext().env;
export const db = (): D1Database => env().DB;

/** A secret of the Worker. In development, a fixed value stands in for it. */
function secret(name: "SESSION_SECRET" | "ENCRYPTION_KEY", dev: string): string {
  const value = env()[name] || (process.env.NODE_ENV !== "production" && dev);
  if (value) return value;
  throw new Error(`${name} is not set (Cloudflare → Settings → Variables and Secrets)`);
}

/** Key of the session and access link tokens. */
export const sessionSecret = () => secret("SESSION_SECRET", "dev-only-session-secret");

/** Key that encrypts the private key of the GitHub App. */
export const encryptionKey = () => secret("ENCRYPTION_KEY", "ZGV2LW9ubHktZW5jcnlwdGlvbi1rZXktMzJieXRlcyE="); // "dev-only-encryption-key-32bytes!"
