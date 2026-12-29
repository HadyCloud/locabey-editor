import { ALLERGENS, type Allergen } from "@/menu/allergens";
import { cx } from "./ui";

export function AllergenIcon({ allergen, className }: { allergen: Allergen; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cx("shrink-0", className)}
    >
      <path d={ALLERGENS[allergen].icon} />
    </svg>
  );
}

/** The allergens of a dish, in one line of icons. */
export function AllergenIcons({ allergens }: { allergens: Allergen[] }) {
  const names = allergens.map((key) => ALLERGENS[key].fr).join(", ");
  return (
    <span
      role="img"
      aria-label={`Allergènes : ${names}`}
      title={names}
      className="mt-1 flex flex-wrap gap-1.5"
    >
      {allergens.map((key) => (
        <AllergenIcon key={key} allergen={key} className="size-[1.125rem]" />
      ))}
    </span>
  );
}
