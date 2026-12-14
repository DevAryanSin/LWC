"use client";

import { Check, Pencil, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { MAX_DISPLAY_NAME_LENGTH, normalizeDisplayName } from "@/lib/names";

interface EditableNameProps {
  value: string;
  onSave: (name: string) => void;
}

export function EditableName({ value, onSave }: EditableNameProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef(false);

  useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    } else if (returnFocusRef.current) {
      returnFocusRef.current = false;
      requestAnimationFrame(() => editButtonRef.current?.focus());
    }
  }, [isEditing]);

  function startEditing() {
    setDraft(value);
    setError("");
    setIsEditing(true);
  }

  function cancelEditing() {
    returnFocusRef.current = true;
    setIsEditing(false);
    setError("");
  }

  function commit() {
    const normalized = normalizeDisplayName(draft);

    if (!normalized) {
      setError("Please enter a name before saving.");
      inputRef.current?.focus();
      return;
    }

    returnFocusRef.current = true;
    onSave(normalized);
    setIsEditing(false);
    setError("");
  }

  if (isEditing) {
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          commit();
        }}
        className="anim-fade"
      >
        <label htmlFor="display-name" className="sr-only">
          Display name on your card
        </label>
        <div className="relative">
          <input
            ref={inputRef}
            id="display-name"
            name="display-name"
            type="text"
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              if (error) setError("");
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                cancelEditing();
              }
            }}
            maxLength={MAX_DISPLAY_NAME_LENGTH}
            autoComplete="name"
            autoCapitalize="words"
            spellCheck={false}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "display-name-error" : "display-name-help"}
            className="h-[62px] w-full rounded-2xl border-2 border-[#c6dafc] bg-white px-4 pr-16 text-[22px] font-semibold tracking-[-0.02em] text-ink shadow-[0_0_0_4px_rgba(66,133,244,0.08)] outline-none transition focus:border-google-blue focus:shadow-[0_0_0_4px_rgba(66,133,244,0.14)] sm:h-[66px] sm:text-2xl"
          />
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[11px] font-medium tabular-nums text-slate-400">
            {Array.from(draft).length}/{MAX_DISPLAY_NAME_LENGTH}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="submit"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#1a73e8] px-4 text-[13px] font-semibold text-white shadow-[0_6px_16px_-8px_rgba(26,115,232,0.8)] transition hover:bg-[#1765cc] active:scale-[0.98] sm:h-10"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            Save name
          </button>
          <button
            type="button"
            onClick={cancelEditing}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl px-3.5 text-[13px] font-medium text-muted transition hover:bg-[#f1f3f4] hover:text-ink sm:h-10"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            Cancel
          </button>
          <span className="ml-auto hidden text-[11px] text-slate-400 sm:inline">
            Press Enter to save
          </span>
        </div>

        {error ? (
          <p id="display-name-error" role="alert" className="mt-2 text-[12px] font-medium text-[#c5221f]">
            {error}
          </p>
        ) : (
          <p id="display-name-help" className="mt-2 text-[12px] text-slate-500">
            This updates on your card instantly.
          </p>
        )}
      </form>
    );
  }

  return (
    <div>
      <button
        ref={editButtonRef}
        type="button"
        onClick={startEditing}
        aria-label={`Edit your display name. Current name: ${value}`}
        className="group flex w-full items-center justify-between gap-4 rounded-2xl border border-line bg-[#f8f9fa] px-4 py-4 text-left transition hover:border-[#c6dafc] hover:bg-[#f4f8ff] active:scale-[0.995] sm:px-5"
      >
        <span className="min-w-0 break-words text-[22px] font-semibold leading-tight tracking-[-0.025em] text-ink sm:text-2xl">
          {value}
        </span>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[11px] font-semibold text-muted shadow-[0_1px_2px_rgba(60,64,67,0.05)] transition group-hover:border-[#c6dafc] group-hover:text-[#1a73e8]">
          <Pencil className="h-3 w-3" aria-hidden="true" />
          Edit
        </span>
      </button>
      <p className="mt-2 text-[12px] text-slate-500">This is the name that appears on your milestone card.</p>
    </div>
  );
}
