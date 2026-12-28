/**
 * The 14 allergens a restaurant must announce (EU regulation 1169/2011, annex II), in the order of the law: their
 * key in content/carte.json, their name and their drawing. Each website copies this file as it is: see docs/carte.md.
 *
 * An icon never stands alone: the law asks for words, so the names must be readable from every page that shows icons,
 * and ALLERGENS_NOTE with them.
 *
 * `icon`: an SVG path on a 24 × 24 grid, drawn as a line (no fill, round ends, 1.75 thick). Those of peanuts, celery,
 * mustard, sesame, sulphites and lupin are ours. The others come from Lucide (https://lucide.dev), © Lucide Icons and
 * Contributors, ISC licence: free to use, copy, modify and distribute as long as this notice is kept, without warranty.
 */
export const ALLERGENS = {
  gluten: {
    fr: "Gluten",
    en: "Gluten",
    es: "Gluten",
    ar: "غلوتين",
    icon: "M2 22 16 8M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94ZM7.47 8.53 9 7l1.53 1.53a3.5 3.5 0 0 1 0 4.94L9 15l-1.53-1.53a3.5 3.5 0 0 1 0-4.94ZM11.47 4.53 13 3l1.53 1.53a3.5 3.5 0 0 1 0 4.94L13 11l-1.53-1.53a3.5 3.5 0 0 1 0-4.94ZM20 2h2v2a4 4 0 0 1-4 4h-2V6a4 4 0 0 1 4-4ZM11.47 17.47 13 19l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L5 19l1.53-1.53a3.5 3.5 0 0 1 4.94 0ZM15.47 13.47 17 15l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L9 15l1.53-1.53a3.5 3.5 0 0 1 4.94 0ZM19.47 9.47 21 11l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L13 11l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z",
  },
  crustaceans: {
    fr: "Crustacés",
    en: "Crustaceans",
    es: "Crustáceos",
    ar: "قشريات",
    icon: "M10 2a3.28 3.28 0 0 0 3.227 1.798l6.17-.561A1 1 0 1 1 19.614 8H8.5a6.44 6.44 0 0 0-5.63 9.75A6.5 6.5 0 0 0 8.5 21c1.38 0 2-.5 2.5-1M10 8a8.5 8.5 0 0 0 0 8M11 22c-.5-.5-1.12-1-2.5-1a1 1 0 0 1 0-5H12a7 7 0 0 0 7-7V8M13 12h.01M8 16c-2 0-4.5-4-4-6",
  },
  eggs: {
    fr: "Œufs",
    en: "Eggs",
    es: "Huevos",
    ar: "بيض",
    icon: "M12 2C8 2 4 8 4 14a8 8 0 0 0 16 0c0-6-4-12-8-12",
  },
  fish: {
    fr: "Poissons",
    en: "Fish",
    es: "Pescado",
    ar: "سمك",
    icon: "M6.5 12c.94-3.46 4.94-6 8.5-6 3.56 0 6.06 2.54 7 6-.94 3.47-3.44 6-7 6s-7.56-2.53-8.5-6ZM18 12v.5M16 17.93a9.77 9.77 0 0 1 0-11.86M7 10.67C7 8 5.58 5.97 2.73 5.5c-1 1.5-1 5 .23 6.5-1.24 1.5-1.24 5-.23 6.5C5.58 18.03 7 16 7 13.33M10.46 7.26C10.2 5.88 9.17 4.24 8 3h5.8a2 2 0 0 1 1.98 1.67l.23 1.4M16.01 17.93l-.23 1.4A2 2 0 0 1 13.8 21H9.5a5.96 5.96 0 0 0 1.49-3.98",
  },
  peanuts: {
    fr: "Arachides",
    en: "Peanuts",
    es: "Cacahuetes",
    ar: "فول سوداني",
    icon: "M17.7 3.1a5 5 0 0 0-6.9 1.2c-1.1 1.7-.5 3-1.4 4.3-.9 1.3-3.3 1.1-4.7 3.2a6 6 0 0 0 9.9 6.9c1.4-2 .4-4.2 1.3-5.5.9-1.3 2.3-1.2 3.4-2.9a5 5 0 0 0-1.6-7.2ZM14.5 7h.01M16.8 9.2h.01M8.3 13.6h.01M11 16.4h.01",
  },
  soy: {
    fr: "Soja",
    en: "Soya",
    es: "Soja",
    ar: "صويا",
    icon: "M10.165 6.598C9.954 7.478 9.64 8.36 9 9c-.64.64-1.521.954-2.402 1.165A6 6 0 0 0 8 22c7.732 0 14-6.268 14-14a6 6 0 0 0-11.835-1.402ZM5.341 10.62a4 4 0 1 0 5.279-5.28",
  },
  milk: {
    fr: "Lait",
    en: "Milk",
    es: "Leche",
    ar: "حليب",
    icon: "M8 2h8M9 2v2.789a4 4 0 0 1-.672 2.219l-.656.984A4 4 0 0 0 7 10.212V20a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-9.789a4 4 0 0 0-.672-2.219l-.656-.984A4 4 0 0 1 15 4.788V2M7 15a6.472 6.472 0 0 1 5 0 6.47 6.47 0 0 0 5 0",
  },
  nuts: {
    fr: "Fruits à coque",
    en: "Nuts",
    es: "Frutos de cáscara",
    ar: "مكسرات",
    icon: "M16.847 5.847 20 9a7.23 7.23 0 0 1 1.551 7.516C21.241 17.352 21 17.932 21 19v1a1 1 0 0 1-1 1h-1c-1.069 0-1.648.242-2.485.552A7.2 7.2 0 0 1 9.002 20l-3.155-3.153M18.21 5.43c-1.71.69-5.07 1.07-6.71 1.07.46 1.38.91 2.74.61 4.88a.88.88 0 0 1-.73.74c-1.78.28-3.54-.17-4.88-.62 0 1.64-.38 5-1.07 6.71-.21.52-.82.55-1.17.12A10 10 0 0 1 18.33 4.26c.43.35.4.97-.12 1.17M4.93 4.93 3 3a.7.7 0 0 1 0-1",
  },
  celery: {
    fr: "Céleri",
    en: "Celery",
    es: "Apio",
    ar: "كرفس",
    icon: "M7 10v7a5 5 0 0 0 10 0v-7M10.5 11v10.5M13.5 11v10.5M7 10C4.2 9.3 3 6.5 4 3.5 6.9 4.3 8.2 7 7 10ZM12 8.5c-2.2-1.8-2.2-4.7 0-6.5 2.2 1.8 2.2 4.7 0 6.5ZM17 10c2.8-.7 4-3.5 3-6.5-2.9.8-4.2 3.5-3 6.5Z",
  },
  mustard: {
    fr: "Moutarde",
    en: "Mustard",
    es: "Mostaza",
    ar: "خردل",
    icon: "M12 2v3M10 9l1-4h2l1 4M7 12a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v8a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2ZM7 14h10M7 18h10",
  },
  sesame: {
    fr: "Sésame",
    en: "Sesame",
    es: "Sésamo",
    ar: "سمسم",
    icon: "M7 2.5C8.7 4.3 9.5 5.7 9.5 7a2.5 2.5 0 0 1-5 0C4.5 5.7 5.3 4.3 7 2.5ZM17 2.5c1.7 1.8 2.5 3.2 2.5 4.5a2.5 2.5 0 0 1-5 0c0-1.3.8-2.7 2.5-4.5ZM12 11c1.7 1.8 2.5 3.2 2.5 4.5a2.5 2.5 0 0 1-5 0c0-1.3.8-2.7 2.5-4.5ZM4.5 13.5C6.2 15.3 7 16.7 7 18a2.5 2.5 0 0 1-5 0c0-1.3.8-2.7 2.5-4.5ZM19.5 13.5C21.2 15.3 22 16.7 22 18a2.5 2.5 0 0 1-5 0c0-1.3.8-2.7 2.5-4.5Z",
  },
  sulphites: {
    fr: "Sulfites",
    en: "Sulphites",
    es: "Sulfitos",
    ar: "كبريتيت",
    icon: "M7.5 8.2A3.2 3.2 0 0 0 4.7 7C3 7 2 8 2 9.4 2 12.6 7.5 11.4 7.5 14.6 7.5 16 6.3 17 4.6 17A3.4 3.4 0 0 1 1.7 15.6M11 10.2a3 3.2 0 0 1 6 0v3.6a3 3.2 0 0 1-6 0ZM20 16.3c.2-.8.7-1.2 1.4-1.2 2 0 2.1 2.1.6 3.3L20 20.5h3",
  },
  lupin: {
    fr: "Lupin",
    en: "Lupin",
    es: "Altramuces",
    ar: "ترمس",
    icon: "M12 22V6.5M9.8 4.2a2.2 2.2 0 1 0 4.4 0 2.2 2.2 0 1 0-4.4 0M6 8.4a2.2 2.2 0 1 0 4.4 0 2.2 2.2 0 1 0-4.4 0M13.6 8.4a2.2 2.2 0 1 0 4.4 0 2.2 2.2 0 1 0-4.4 0M5.4 13.8a2.2 2.2 0 1 0 4.4 0 2.2 2.2 0 1 0-4.4 0M14.2 13.8a2.2 2.2 0 1 0 4.4 0 2.2 2.2 0 1 0-4.4 0M12 11.5c-.4-1-.9-1.7-1.7-2.2M12 11.5c.4-1 .9-1.7 1.7-2.2M12 16.8c-.5-.9-1.2-1.6-2.3-2M12 16.8c.5-.9 1.2-1.6 2.3-2M12 22c-1.2-1.9-3-3-5.5-3M12 22c1.2-1.9 3-3 5.5-3",
  },
  molluscs: {
    fr: "Mollusques",
    en: "Molluscs",
    es: "Moluscos",
    ar: "رخويات",
    icon: "M14 11a2 2 0 1 1-4 0 4 4 0 0 1 8 0 6 6 0 0 1-12 0 8 8 0 0 1 16 0 10 10 0 1 1-20 0 11.93 11.93 0 0 1 2.42-7.22 2 2 0 1 1 3.16 2.44",
  },
} as const;

export const ALLERGENS_TITLE = {
  fr: "Allergènes",
  en: "Allergens",
  es: "Alérgenos",
  ar: "مسببات الحساسية",
} as const;

/** No icon only means that nothing was declared. */
export const ALLERGENS_NOTE = {
  fr: "Un plat sans icône peut quand même contenir un allergène\u00a0: demandez à l'équipe.",
  en: "A dish without icons may still contain an allergen: please ask the team.",
  es: "Un plato sin iconos también puede contener un alérgeno: pregunte al equipo.",
  ar: "قد يحتوي طبق بلا أيقونات أيضًا على مسببات للحساسية: يُرجى سؤال الفريق.",
} as const;

export type Allergen = keyof typeof ALLERGENS;
export const ALLERGEN_KEYS = Object.keys(ALLERGENS) as [Allergen, ...Allergen[]];
