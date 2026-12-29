import { ALLERGEN_KEYS, ALLERGENS } from "@/menu/allergens";

it("has the 14 allergens of the law, each with its names and its drawing", () => {
  expect(ALLERGEN_KEYS).toHaveLength(14);
  for (const { icon, ...names } of Object.values(ALLERGENS)) {
    expect(Object.keys(names)).toEqual(["fr", "en", "es", "ar"]);
    expect(Object.values(names).every(Boolean)).toBe(true);
    // One path: a relative start would move with the shape drawn before it.
    expect(icon).toMatch(/^M[\d.]/);
    expect(icon).not.toMatch(/m/);
  }
});
