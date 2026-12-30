"use client";

import { ChevronDown, RotateCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { ALLERGEN_KEYS, ALLERGENS, type Allergen } from "@/menu/allergens";
import type { AllergenTick } from "@/menu/edit";
import { AllergenIcon } from "./Allergens";
import { useConfirmLeave, useReady } from "./forms";
import { BottomBar, PublishBar } from "./PublishBar";
import { buttonClass, cx } from "./ui";

type TableDish = {
  id: string;
  name: string;
  description?: string;
  hidden?: boolean;
  /** Carries the mark "Sans gluten": it has to be removed before gluten can be ticked. */
  glutenFree?: boolean;
  allergens: Allergen[];
};
type TableCategory = { id: string; name: string; dishes: TableDish[] };
type OnTick = (dishes: TableDish[], allergen: Allergen, on: boolean) => void;

const canHave = (dish: TableDish, allergen: Allergen) => allergen !== "gluten" || !dish.glutenFree;

/** Every dish of the menu and the 14 allergens, a box for each, saved as soon as it is ticked. */
export function AllergenTable({
  base,
  categories,
  changes: before,
}: {
  /** Address of the menu. */
  base: string;
  categories: TableCategory[];
  /** Those that were waiting for the publication when the page was made. */
  changes: number;
}) {
  const ready = useReady();
  const { save, status, message, changes = before } = useSaving(`${base}/allergens/save`);
  /** What the dishes contain, for those changed since the page was opened. */
  const [ticked, setTicked] = useState<Record<string, Allergen[]>>({});
  const contents = (dish: TableDish) => ticked[dish.id] ?? dish.allergens;
  /** The boxes a whole category has just changed. */
  const [last, setLast] = useState<Parameters<OnTick> | null>(null);

  const tick = useCallback<OnTick>(
    (dishes, allergen, on) => {
      setTicked((all) => {
        const next = { ...all };
        for (const dish of dishes) {
          const has = next[dish.id] ?? dish.allergens;
          next[dish.id] = ALLERGEN_KEYS.filter((key) => (key === allergen ? on : has.includes(key)));
        }
        return next;
      });
      setLast(null);
      save(dishes.map(({ id }) => ({ id, allergen, on })));
    },
    [save],
  );
  const tickCategory: OnTick = (dishes, allergen, on) => {
    const others = dishes.filter((dish) => contents(dish).includes(allergen) !== on);
    tick(others, allergen, on);
    setLast([others, allergen, on]);
  };

  return (
    <>
      <div className="tick-frame isolate border-y border-line bg-surface shadow-card">
        {/* `autoComplete`: otherwise a browser may put back the boxes of a former visit. */}
        <form autoComplete="off" onSubmit={(e) => e.preventDefault()}>
          {/* A box ticked before the scripts run would not be saved. */}
          <fieldset disabled={!ready}>
            <legend className="sr-only">Allergènes de chaque plat</legend>
            <table className="tick-table">
              <thead>
                <tr>
                  <td className="names">
                    <GoTo categories={categories} />
                  </td>
                  {ALLERGEN_KEYS.map((key) => (
                    <th key={key} scope="col" id={`a-${key}`}>
                      <AllergenIcon allergen={key} className="mx-auto mb-1 size-5.5" />
                      {hyphenated(ALLERGENS[key].fr)}
                    </th>
                  ))}
                </tr>
              </thead>
              {categories.map((category) => (
                <tbody key={category.id}>
                  <CategoryRow category={category} contents={contents} onTick={tickCategory} />
                  {category.dishes.map((dish) => (
                    <DishRow key={dish.id} base={base} dish={dish} contents={contents(dish)} onTick={tick} />
                  ))}
                </tbody>
              ))}
            </table>
          </fieldset>
        </form>
      </div>

      {status === "failed" ? (
        <BottomBar>
          <p role="alert" className="min-w-0 flex-1 basis-40 text-sm font-semibold">
            {message}
          </p>
          <button type="button" className={buttonClass("secondary", "min-h-10")} onClick={() => save([])}>
            <RotateCw aria-hidden="true" />
            Réessayer
          </button>
        </BottomBar>
      ) : (
        (changes > 0 || last || status === "saving") && (
          <PublishBar changes={changes} href={`${base}/publish`}>
            {last ? (
              <Undo last={last} onUndo={tick} />
            ) : (
              status && (
                <p className="text-xs opacity-75">{status === "saving" ? "Enregistrement…" : "Enregistré"}</p>
              )
            )}
          </PublishBar>
        )
      )}
    </>
  );
}

/** Where the longest names may be cut when their column is narrow. */
const hyphenated = (name: string) => name.replace(/^(Crusta|Arachi|Moutar|Mollus)/, "$1\u00ad");

/** In the corner of the table, always in sight. */
function GoTo({ categories }: { categories: TableCategory[] }) {
  if (categories.length < 2) return null;
  return (
    <span className="relative block">
      <select
        aria-label="Aller à une catégorie"
        value=""
        onChange={(e) => document.getElementById(`c-${e.target.value}`)?.scrollIntoView()}
        className="min-h-11 w-full appearance-none truncate rounded-xl border border-line-strong bg-field pr-7 pl-2.5 text-base font-semibold text-ink"
      >
        <option value="" disabled hidden>
          Aller à…
        </option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-2 my-auto size-4"
      />
    </span>
  );
}

/** The name of a category, and a box per allergen for all its dishes at once. */
function CategoryRow({
  category: { id, name, dishes },
  contents,
  onTick,
}: {
  category: TableCategory;
  contents: (dish: TableDish) => Allergen[];
  onTick: OnTick;
}) {
  const several = dishes.length > 1;
  return (
    <tr id={`c-${id}`} className="category">
      <th scope="rowgroup" id={`n-${id}`} className="names">
        <span className="font-display text-base/5 font-semibold text-ink">{name}</span>
        {several && <span className="block text-xs font-normal text-muted">Toute la catégorie</span>}
      </th>
      {ALLERGEN_KEYS.map((key) => {
        const able = dishes.filter((dish) => canHave(dish, key));
        const on = able.filter((dish) => contents(dish).includes(key)).length;
        return (
          <td key={key}>
            {several && able.length > 0 && (
              <input
                type="checkbox"
                aria-labelledby={`n-${id} a-${key}`}
                checked={on === able.length}
                ref={(box) => {
                  if (box) box.indeterminate = on > 0 && on < able.length;
                }}
                onChange={(e) => onTick(able, key, e.target.checked)}
              />
            )}
          </td>
        );
      })}
    </tr>
  );
}

const DishRow = memo(function DishRow({
  base,
  dish,
  contents,
  onTick,
}: {
  base: string;
  dish: TableDish;
  contents: Allergen[];
  onTick: OnTick;
}) {
  return (
    <tr>
      <th scope="row" className="names">
        <span id={`d-${dish.id}`} className={cx("font-semibold", dish.hidden ? "text-muted" : "text-ink")}>
          {dish.name}
        </span>
        {dish.hidden && <span className="text-xs font-normal text-muted"> Masqué</span>}
        {/* Where only some of the columns are in sight. The boxes say the same. */}
        {contents.length > 0 && (
          <span aria-hidden="true" className="mt-0.5 flex flex-wrap gap-1 text-brand-ink lg:hidden">
            {contents.map((key) => (
              <AllergenIcon key={key} allergen={key} className="size-4" />
            ))}
          </span>
        )}
        {dish.description && (
          <span className="block truncate text-xs font-normal text-muted max-lg:hidden">
            {dish.description}
          </span>
        )}
      </th>
      {ALLERGEN_KEYS.map((key) => (
        <td key={key}>
          {canHave(dish, key) ? (
            <input
              type="checkbox"
              aria-labelledby={`d-${dish.id} a-${key}`}
              checked={contents.includes(key)}
              onChange={(e) => onTick([dish], key, e.target.checked)}
            />
          ) : (
            <Link
              href={`${base}/item/${dish.id}`}
              prefetch={false}
              aria-label={`Sans gluten : ouvrir la fiche de ${dish.name}`}
              className="absolute inset-0 grid place-items-center text-center text-[0.6875rem]/[0.8125rem] text-muted underline underline-offset-2"
            >
              Sans gluten
            </Link>
          )}
        </td>
      ))}
    </tr>
  );
});

function Undo({ last, onUndo }: { last: Parameters<OnTick>; onUndo: OnTick }) {
  const [dishes, allergen, on] = last;
  return (
    <p role="status" className="text-xs">
      {ALLERGENS[allergen].fr} : {dishes.length} {dishes.length > 1 ? "plats" : "plat"}{" "}
      {on ? "coché" : "décoché"}
      {dishes.length > 1 && "s"}.{" "}
      <button
        type="button"
        className="-my-3 min-h-11 font-semibold underline underline-offset-2"
        onClick={() => onUndo(dishes, allergen, !on)}
      >
        Annuler
      </button>
    </p>
  );
}

/** Boxes per request. A request that must leave even when the page is closed is limited to 64 kB. */
const BATCH = 200;

type Answer = { changes?: number; message?: string };

/** Saves in the background, one request at a time: what is ticked meanwhile leaves with the next one. */
function useSaving(url: string) {
  const router = useRouter();
  const [state, setState] = useState<Answer & { status?: "saving" | "saved" | "failed" }>({});
  /** What the server has not confirmed yet, by box. */
  const waiting = useRef(new Map<string, AllergenTick>());
  const busy = useRef(false);
  const open = useRef(true);
  /** The browser still has the pages as they were before: the "back" button would show them. */
  const outdated = useRef(false);

  const refreshOnceLeft = useCallback(() => {
    if (open.current || busy.current || !outdated.current) return;
    outdated.current = false;
    router.refresh();
  }, [router]);

  const save = useCallback(
    async (ticks: AllergenTick[]) => {
      for (const tick of ticks) waiting.current.set(`${tick.id} ${tick.allergen}`, tick);
      if (busy.current) return;
      busy.current = true;
      setState((s) => ({ ...s, status: "saving" }));
      let message: string | undefined;
      while (waiting.current.size && !message) {
        const batch = [...waiting.current].slice(0, BATCH);
        const answer = await send(
          url,
          batch.map(([, tick]) => tick),
        );
        message = answer.message;
        if (message) break;
        outdated.current = true;
        // A box changed again since then waits for its turn.
        for (const [box, tick] of batch) if (waiting.current.get(box) === tick) waiting.current.delete(box);
        setState((s) => ({ ...s, changes: answer.changes }));
      }
      busy.current = false;
      setState((s) => ({ ...s, message, status: message ? "failed" : "saved" }));
      refreshOnceLeft();
    },
    [url, refreshOnceLeft],
  );

  useConfirmLeave(() => state.status === "failed");
  useEffect(() => {
    open.current = true;
    const again = () => {
      if (waiting.current.size) save([]);
    };
    // The page is closed before the end: what is left goes at once.
    const flush = () => {
      if (waiting.current.size) send(url, [...waiting.current.values()].slice(0, BATCH));
    };
    window.addEventListener("online", again);
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("online", again);
      window.removeEventListener("pagehide", flush);
      open.current = false;
      refreshOnceLeft();
    };
  }, [url, save, refreshOnceLeft]);
  return { ...state, save };
}

async function send(url: string, ticks: AllergenTick[]): Promise<Answer> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(ticks),
      // Even if the page is closed right after.
      keepalive: true,
    });
    // No longer signed in: the page itself leads to the sign-in.
    if (res.redirected) window.location.reload();
    const answer = (await res.json()) as Answer;
    if (res.ok || answer.message) return answer;
  } catch {}
  return { message: "Pas enregistré. Vérifiez votre connexion, puis réessayez." };
}
