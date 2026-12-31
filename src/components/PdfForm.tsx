"use client";

import { Download, LoaderCircle, Printer, Share } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { buttonClass, Card, cx } from "./ui";

const FAILED = "Le PDF n'a pas pu être créé. Vérifiez votre connexion, puis réessayez.";

/**
 * The PDF: made by the server, kept by the page until it is downloaded or shared. Sent before the scripts run, the form
 * still downloads it.
 */
export function PdfForm({ fileUrl }: { fileUrl: string }) {
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const create = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setCreating(true);
    try {
      const res = await fetch(fileUrl, { method: "POST" });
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
  };

  return (
    <form action={fileUrl} method="post" onSubmit={create}>
      <Card className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {file ? (
          <Ready file={file} />
        ) : (
          <>
            <p
              role={error ? "alert" : "status"}
              className={cx("text-sm", error ? "text-bad-ink" : "text-ink-2")}
            >
              {creating
                ? "Quelques secondes…"
                : error ||
                  "Toute votre carte en PDF, avec les photos des plats, au format A4 et dans le style de votre site."}
            </p>
            <button type="submit" disabled={creating} className={buttonClass("primary", "shrink-0")}>
              {creating ? (
                <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
              ) : (
                <Printer aria-hidden="true" />
              )}
              {creating ? "Création du PDF" : "Générer le PDF"}
            </button>
          </>
        )}
      </Card>
    </form>
  );
}

/** A phone prints from its sharing menu; it is also how the PDF leaves for somebody else. */
function Ready({ file }: { file: File }) {
  const download = useRef<HTMLAnchorElement>(null);
  const share = matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] });
  const button = "whitespace-nowrap max-sm:flex-1 max-sm:px-2.5";
  useEffect(() => {
    const link = download.current;
    if (!link) return;
    link.href = URL.createObjectURL(file);
    link.focus({ preventScroll: true });
    return () => URL.revokeObjectURL(link.href);
  }, [file]);
  return (
    <>
      <p role="status" className="text-sm font-semibold text-ink">
        Votre PDF est prêt.
      </p>
      <div className="flex flex-wrap gap-2">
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
