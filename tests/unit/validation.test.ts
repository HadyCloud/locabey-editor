import { isEmail, originOf, passwordProblem, slugify } from "@/lib/validation";

it("keeps the origin of a website, and refuses anything else", () => {
  expect(originOf(" https://www.maison-l.fr/menu?x=1 ")).toBe("https://www.maison-l.fr");
  expect(originOf("http://localhost:4000/accueil")).toBe("http://localhost:4000");
  for (const url of ["www.maison-l.fr", "javascript:alert(1)", "ftp://maison-l.fr", ""]) {
    expect(originOf(url)).toBeNull();
  }
});

it("makes readable slugs", () => {
  expect(slugify("Maison L")).toBe("maison-l");
  expect(slugify("Za'atar Café")).toBe("zaatar-cafe");
  expect(slugify("  L\u2019Été à Lille !")).toBe("lete-a-lille");
  expect(slugify("***")).toBe("");
});

it("checks emails and passwords", () => {
  expect([isEmail("chef@maison-l.fr"), isEmail("chef@maison"), isEmail("a b@c.fr")]).toEqual([
    true,
    false,
    false,
  ]);
  expect(passwordProblem("123456789")).toContain("10 caractères");
  expect(passwordProblem("1234567890")).toBeNull();
  expect(passwordProblem("x".repeat(201))).toBe("Mot de passe trop long.");
});
