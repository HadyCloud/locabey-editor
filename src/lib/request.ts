import { headers } from "next/headers";

/** Address of the app, as opened by the browser: "https://editor.locabey.com". */
export async function baseUrl(): Promise<string> {
  const host = (await headers()).get("host") ?? "localhost:3000";
  return `${/^(?:localhost|127\.)/.test(host) ? "http" : "https"}://${host}`;
}

export async function clientIp(): Promise<string> {
  return (await headers()).get("cf-connecting-ip") ?? "unknown";
}
