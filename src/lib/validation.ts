export const PASSWORD_MIN = 10;

/** Why this password is refused, or null when it is fine. */
export function passwordProblem(password: string): string | null {
  if (password.length < PASSWORD_MIN) return `Mot de passe : ${PASSWORD_MIN} caractères minimum.`;
  return password.length > 200 ? "Mot de passe trop long." : null;
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 200;
}

/** "https://www.maison-l.fr/menu" → "https://www.maison-l.fr" (null if not an http(s) address). */
export function originOf(url: string): string | null {
  try {
    const u = new URL(url.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.origin : null;
  } catch {
    return null;
  }
}

/** "L'Été à Lille" → "lete-a-lille" */
export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}
