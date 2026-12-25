import { decryptSecret, encryptSecret, hashPassword, hmac, randomToken, verifyPassword } from "@/lib/crypto";

describe("crypto", () => {
  it("hashes and verifies passwords", async () => {
    const stored = await hashPassword("correct horse battery");
    expect(stored).toMatch(/^pbkdf2\$100000\$/);
    expect(await verifyPassword("correct horse battery", stored)).toBe(true);
    expect(await verifyPassword("wrong", stored)).toBe(false);
    expect(await verifyPassword("x", null)).toBe(false);
  });

  it("encrypts secrets with AES-GCM and refuses another key", async () => {
    const key = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
    const other = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
    const enc = await encryptSecret("private key", key);
    expect(enc).not.toContain("private");
    expect(await decryptSecret(enc, key)).toBe("private key");
    await expect(decryptSecret(enc, other)).rejects.toThrow();
  });

  it("makes unique URL-safe tokens and stable HMACs", async () => {
    const a = randomToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a).not.toBe(randomToken());
    expect(await hmac("s", "t")).toBe(await hmac("s", "t"));
    expect(await hmac("s", "t")).not.toBe(await hmac("s2", "t"));
  });
});
