"use client";

import { Download, LoaderCircle, Printer, Share } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { buttonClass, Card, cx } from "./ui";

type Category = { id: string; name: string; dishes: { id: string; name: string; photo: string }[] };

const FAILED = "Le PDF n'a pas pu être créé. Vérifiez votre connexion, puis réessayez.";

/**
 * The photos to print, then the PDF: made by the server, kept by the page until it is downloaded or shared. Sent before
 * the scripts run, the form still downloads it.
 */
export function PdfForm({
  fileUrl,
  categories,
  withoutPhoto,
}: {
  fileUrl: string;
  /** The dishes that have a photo. */
  categories: Category[];
  /** Dishes left unticked the last time. */
  withoutPhoto: string[];
}) {
  const router = useRouter();
  const all = categories.flatMap((c) => c.dishes.map((d) => d.id));
  const [ticked, setTicked] = useState(() => new Set(all.filter((id) => !withoutPhoto.includes(id))));
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const choose = (ids: string[]) => {
    setTicked(new Set(ids));
    // The PDF no longer matches.
    setFile(null);
  };

  const create = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const body = new FormData(e.currentTarget);
    setError("");
    setCreating(true);
    try {
      const res = await fetch(fileUrl, { method: "POST", body });
      // No longer signed in: the page itself leads to the sign-in.
      if (res.redirected) return window.location.reload();
      const type = res.headers.get("content-type") ?? "";
      if (type.startsWith("text/plain")) setError(await res.text());
      else if (!res.ok || type !== "application/pdf") setError(FAILED);
      else {
        const name = /filename="(.+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "carte.pdf";
        setFile(new File([await res.blob()], name, { type }));
      }
    } catch {
      setError(FAILED);
    }
    setCreating(false);
    // The choice is kept now, also for who comes back here with the "back" button.
    router.refresh();
  };

  return (
    <form action={fileUrl} method="post" onSubmit={create}>
      {all.length > 0 && (
        <Card className="mt-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold tracking-tight text-ink">Photos des plats</h2>
              <p className="mt-1 text-sm text-muted">Un plat décoché reste sur la carte, sans sa photo.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={creating}
                className={buttonClass("secondary", "min-h-10 max-sm:px-3")}
                onClick={() => choose(all)}
              >
                Tout sélectionner
              </button>
              <button
                type="button"
                disabled={creating}
                className={buttonClass("secondary", "min-h-10 max-sm:px-3")}
                onClick={() => choose([])}
              >
                Tout désélectionner
              </button>
            </div>
          </div>
          {categories.map((c) => (
            <fieldset key={c.id} disabled={creating} className="mt-5">
              <legend className="mb-2 text-sm font-semibold text-ink">{c.name}</legend>
              <div className="grid grid-cols-3 gap-x-2 gap-y-3 sm:grid-cols-5 lg:grid-cols-7">
                {c.dishes.map((dish) => (
                  <label key={dish.id} className="group block cursor-pointer text-xs leading-snug text-ink">
                    <input type="hidden" name="dish" value={dish.id} />
                    <span className="relative mb-1 block aspect-square overflow-hidden rounded-xl bg-surface-3 ring-1 ring-line group-has-checked:ring-2 group-has-checked:ring-brand">
                      {/* biome-ignore lint/performance/noImgElement: already the small version of the photo */}
                      <img
                        src={dish.photo}
                        alt=""
                        loading="lazy"
                        className="size-full object-cover opacity-40 grayscale transition group-has-checked:opacity-100 group-has-checked:grayscale-0 motion-reduce:transition-none"
                      />
                      <input
                        type="checkbox"
                        name="photo"
                        value={dish.id}
                        checked={ticked.has(dish.id)}
                        onChange={(e) =>
                          choose(
                            e.target.checked
                              ? [...ticked, dish.id]
                              : [...ticked].filter((id) => id !== dish.id),
                          )
                        }
                        className="absolute top-1.5 right-1.5 size-5 accent-brand"
                      />
                    </span>
                    {dish.name}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </Card>
      )}

      <div className="sticky bottom-[calc(var(--tab-bar)+0.75rem)] z-10 mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl bg-ink px-4 py-3 text-canvas shadow-pop">
        {file ? (
          <Ready file={file} />
        ) : (
          <>
            <p
              role={error ? "alert" : "status"}
              className={cx("text-sm", error ? "max-sm:w-full sm:flex-1" : "flex-1")}
            >
              {creating
                ? "Quelques secondes…"
                : error ||
                  (all.length > 0 && `${ticked.size} photo${ticked.size > 1 ? "s" : ""} sur ${all.length}`)}
            </p>
            <button type="submit" disabled={creating} className={buttonClass("primary", "min-h-10")}>
              {creating ? (
                <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
              ) : (
                <Printer aria-hidden="true" />
              )}
              {creating ? "Création du PDF" : "Générer le PDF"}
            </button>
          </>
        )}
      </div>
    </form>
  );
}

/** A phone prints from its sharing menu; it is also how the PDF leaves for somebody else. */
function Ready({ file }: { file: File }) {
  const download = useRef<HTMLAnchorElement>(null);
  const share = matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] });
  const button = "min-h-10 whitespace-nowrap max-sm:flex-1 max-sm:px-2.5";
  useEffect(() => {
    const link = download.current;
    if (!link) return;
    link.href = URL.createObjectURL(file);
    link.focus({ preventScroll: true });
    return () => URL.revokeObjectURL(link.href);
  }, [file]);
  return (
    <>
      <p role="status" className="text-sm font-semibold">
        Votre PDF est prêt.
      </p>
      <div className="flex flex-wrap gap-2 max-sm:w-full">
        {/* biome-ignore lint/a11y/useValidAnchor: its address is set as soon as it is shown */}
        <a
          ref={download}
          download={file.name}
          className={buttonClass(share ? "secondary" : "primary", button)}
        >
          <Download aria-hidden="true" />
          Télécharger
        </a>
        {share && (
          <button
            type="button"
            className={buttonClass("primary", button)}
            // Closing the sharing menu is an "error" for the browser.
            onClick={() => navigator.share({ files: [file] }).catch(() => {})}
          >
            <Share aria-hidden="true" />
            Partager ou imprimer
          </button>
        )}
      </div>
    </>
  );
}
