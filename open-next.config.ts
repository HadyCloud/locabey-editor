import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Every page is rendered per request (sessions, live menus): no ISR, so no incremental cache.
export default defineCloudflareConfig();
