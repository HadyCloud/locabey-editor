"use client";

import {
  createContext,
  type ReactNode,
  startTransition,
  useActionState,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/lib/action-state";
import { type ButtonVariant, buttonClass, inputClass, Notice } from "./ui";

const PendingContext = createContext(false);

const never = () => () => {};
/** False until the scripts of the page run: before that, a click cannot ask for a confirmation. */
const useReady = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );

/** Asks before a link of the page (the tabs are always under the thumb) throws away what the form contains. */
function useConfirmLeave(enabled: boolean, state: ActionState) {
  const ref = useRef<HTMLFormElement>(null);
  const saved = useRef<string>(null);
  useEffect(() => {
    const form = ref.current;
    if (!enabled || !form) return;
    const content = () => JSON.stringify([...new FormData(form)]);
    if (saved.current === null || state.status === "ok") saved.current = content();
    const ask = (e: MouseEvent) => {
      const link = e.target instanceof Element && e.target.closest("a");
      const stays = !link || link.pathname === window.location.pathname;
      const newTab = link && (link.target === "_blank" || e.metaKey || e.ctrlKey || e.shiftKey);
      if (stays || newTab || content() === saved.current) return;
      if (window.confirm("Quitter sans enregistrer ? Ce que vous avez changé sur cette page sera perdu."))
        return;
      e.preventDefault();
      e.stopPropagation();
    };
    // Before React sees the click.
    window.addEventListener("click", ask, true);
    return () => window.removeEventListener("click", ask, true);
  }, [enabled, state]);
  return ref;
}

/**
 * Form bound to a server action. `onSubmit` replaces React's own submission, which would empty the fields when the
 * server returns an error. `action` is for a click made before the scripts run: without it the browser would send the
 * form its own way, with the password in the address. `confirmLeave`: for the forms where there is a lot to type.
 */
export function ActionForm({
  action,
  children,
  className,
  confirmLeave = false,
}: {
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
  children: ReactNode;
  className?: string;
  confirmLeave?: boolean;
}) {
  const [state, dispatch, pending] = useActionState(action, { status: "idle" } as ActionState);
  const form = useConfirmLeave(confirmLeave, state);
  return (
    <form
      ref={form}
      className={className}
      action={dispatch}
      onSubmit={(e) => {
        e.preventDefault();
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
        const data = new FormData(e.currentTarget, submitter);
        startTransition(() => dispatch(data));
      }}
    >
      <PendingContext.Provider value={pending}>
        {children}
        {state.status === "error" && (
          <div className="mt-3">
            <Notice tone="error">{state.message}</Notice>
          </div>
        )}
        {state.status === "ok" && (
          <div className="mt-3 space-y-2">
            <Notice tone="ok">{state.message}</Notice>
            {state.link && <CopyBox value={state.link} />}
          </div>
        )}
      </PendingContext.Provider>
    </form>
  );
}

export function SubmitButton({
  children,
  pendingLabel,
  variant = "primary",
  className,
  name,
  value,
  confirm,
  disabled = false,
}: {
  children: ReactNode;
  pendingLabel?: string;
  variant?: ButtonVariant;
  className?: string;
  name?: string;
  value?: string;
  confirm?: string;
  disabled?: boolean;
}) {
  const status = useFormStatus();
  const inActionForm = useContext(PendingContext);
  const ready = useReady();
  const pending = status.pending || inActionForm;
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending || disabled || (Boolean(confirm) && !ready)}
      className={buttonClass(variant, className)}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}

/** Read-only value with a copy button (links to send by hand). */
function CopyBox({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex gap-2">
      <input
        readOnly
        value={value}
        aria-label="Lien"
        className={inputClass}
        onFocus={(e) => e.currentTarget.select()}
      />
      <button
        type="button"
        className={buttonClass("secondary", "shrink-0")}
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        }}
      >
        {copied ? "Copié ✓" : "Copier"}
      </button>
    </div>
  );
}
