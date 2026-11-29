"use client";

import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { BoldIcon, CircleAlertIcon, EllipsisIcon } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { newId, toggleBold } from "@/lib/cv-maker/model";
import type { Suggestion } from "@/lib/cv-maker/suggestions";
import { cn } from "@/lib/utils";

/** What's wrong in the CV, by what it's about, so a field can show its own. Only real problems: not tips, not empty fields. */
export const SuggestionsContext = createContext<Map<string, Suggestion[]>>(new Map());

export const fieldId = (target: string) => `cv-${target.replace(/[^a-z0-9-]/gi, "-")}`;

function Hint({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-1.5 text-xs leading-snug text-foreground">
      <CircleAlertIcon className="mt-px size-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
      <span>{children}</span>
    </li>
  );
}

/** How many problems there are among some things in the CV: shown on a folded section or entry, so folding never hides one. */
export function IssueCount({ targets }: { targets: string[] }) {
  const byTarget = useContext(SuggestionsContext);
  const count = targets.reduce((sum, target) => sum + (byTarget.get(target)?.length ?? 0), 0);
  if (count === 0) return null;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 tabular-nums dark:text-amber-400">
      <CircleAlertIcon className="size-3.5" aria-hidden />
      {count}
      <span className="sr-only">{count === 1 ? " problem" : " problems"}</span>
    </span>
  );
}

// What's folded away in the editor, remembered on this device only. A convenience: without storage everything simply starts open.
const FOLDED_KEY = "remote-jobs:cv-folded";
let folded: Set<string> | null = null;
const foldListeners = new Set<() => void>();

function readFolded(): Set<string> {
  if (!folded) {
    try {
      folded = new Set(JSON.parse(window.localStorage.getItem(FOLDED_KEY) ?? "[]") as string[]);
    } catch {
      folded = new Set();
    }
  }
  return folded;
}

function subscribeFolded(listener: () => void) {
  foldListeners.add(listener);
  return () => void foldListeners.delete(listener);
}

/** Whether one section or entry is folded away, and a toggle for it. */
export function useFolded(key: string): [boolean, () => void] {
  const isFolded = useSyncExternalStore(subscribeFolded, () => readFolded().has(key), () => false);
  const toggle = useCallback(() => {
    const next = new Set(readFolded());
    if (next.has(key)) next.delete(key);
    else next.add(key);
    folded = next;
    try {
      window.localStorage.setItem(FOLDED_KEY, JSON.stringify([...next].slice(-400)));
    } catch {
      // Storage blocked: it stays folded for this visit only.
    }
    for (const listener of foldListeners) listener();
  }, [key]);
  return [isFolded, toggle];
}

/** The problems with one thing in the CV, right under it. */
export function Hints({ target, className }: { target: string; className?: string }) {
  const hints = useContext(SuggestionsContext).get(target);
  if (!hints?.length) return null;
  return (
    <ul className={cn("mt-1.5 grid gap-1", className)}>
      {hints.map((hint) => (
        <Hint key={hint.id}>{hint.title}</Hint>
      ))}
    </ul>
  );
}

const control =
  "w-full min-w-0 rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";
const labelClass = "mb-1 block text-xs font-medium text-muted-foreground";

/** Keeps a text area exactly as tall as its text, as it's typed in and as its width changes. */
function useAutoHeight(ref: React.RefObject<HTMLTextAreaElement | null>, value: string, extra = 0) {
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const fit = () => {
      element.style.height = "auto";
      element.style.height = `${element.scrollHeight + extra}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, value, extra]);
}

// The same split as BOLD, keeping the bold spans (with their markers) as their own parts.
const BOLD_PARTS = /(\*\*(?=\S)[\s\S]+?(?<=\S)\*\*)/g;

/** The text as it will print: bold spans drawn heavier (without changing a letter's width), their markers faint. */
function Marked({ value }: { value: string }) {
  return (
    <>
      {value.split(BOLD_PARTS).map((part, index) =>
        index % 2 === 1 ? (
          <span key={index}>
            <span className="text-muted-foreground/50">**</span>
            <span className="[-webkit-text-stroke:0.035em_currentColor]">{part.slice(2, -2)}</span>
            <span className="text-muted-foreground/50">**</span>
          </span>
        ) : (
          part
        ),
      )}
      {/* Keeps a last empty line as tall as the text area's. */}
      {"\u200b"}
    </>
  );
}

/**
 * A text area that can hold bold. Its own letters are transparent; under them
 * the same text is drawn with bold spans heavier, so the two line up exactly.
 * Select words and press ⌘B / Ctrl+B, or the B that appears over the
 * selection, to make them bold or plain again.
 */
function BoldableTextarea({
  value,
  onChange,
  setRef,
  metrics,
  className,
  onKeyDown,
  ...rest
}: Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange" | "className"> & {
  value: string;
  onChange: (value: string, caret: number) => void;
  setRef: (element: HTMLTextAreaElement | null) => void;
  /** Padding, text size and line height, shared by the text area and the text under it. */
  metrics: string;
  className?: string;
}) {
  const own = useRef<HTMLTextAreaElement | null>(null);
  const pending = useRef<[number, number] | null>(null);
  const [selected, setSelected] = useState(false);

  // Puts the selection back where it belongs after bold is toggled.
  useLayoutEffect(() => {
    const element = own.current;
    const selection = pending.current;
    if (!element || !selection) return;
    pending.current = null;
    element.setSelectionRange(selection[0], selection[1]);
    setSelected(selection[0] !== selection[1]);
  }, [value]);

  const toggle = () => {
    const element = own.current;
    if (!element) return;
    const [next, from, to] = toggleBold(element.value, element.selectionStart, element.selectionEnd);
    pending.current = [from, to];
    onChange(next, to);
  };

  return (
    <div className={cn("relative min-w-0", className)}>
      <div aria-hidden className={cn(metrics, "pointer-events-none absolute inset-0 overflow-hidden break-words whitespace-pre-wrap")}>
        <Marked value={value} />
      </div>
      <textarea
        {...rest}
        ref={(element) => {
          own.current = element;
          setRef(element);
        }}
        value={value}
        onChange={(event) => onChange(event.target.value, event.target.selectionStart)}
        onSelect={(event) => setSelected(event.currentTarget.selectionStart !== event.currentTarget.selectionEnd)}
        onBlur={() => setSelected(false)}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "b") {
            event.preventDefault();
            toggle();
            return;
          }
          onKeyDown?.(event);
        }}
        className={cn(
          metrics,
          "relative block w-full min-w-0 resize-none overflow-hidden bg-transparent text-transparent caret-foreground outline-none selection:bg-primary/30 selection:text-transparent",
        )}
      />
      {selected && (
        <button
          type="button"
          // Keeps the selection while the button is pressed.
          onMouseDown={(event) => event.preventDefault()}
          onClick={toggle}
          aria-label="Bold"
          title="Bold (⌘B)"
          className="absolute -top-9 right-0 z-20 grid size-8 place-items-center rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-black/10 transition-colors hover:bg-muted dark:ring-white/10"
        >
          <BoldIcon className="size-4" aria-hidden />
        </button>
      )}
    </div>
  );
}

export function TextField({
  label,
  value,
  onChange,
  target,
  type = "text",
  className,
  autoComplete = "off",
  hideLabel = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  target?: string;
  type?: "text" | "email" | "tel" | "url";
  className?: string;
  autoComplete?: string;
  hideLabel?: boolean;
}) {
  const id = useId();
  return (
    <div className={cn("min-w-0", className)} id={target ? fieldId(target) : undefined}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : labelClass}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        autoComplete={autoComplete}
        onChange={(event) => onChange(event.target.value)}
        className={cn(control, "h-9")}
      />
      {target && <Hints target={target} />}
    </div>
  );
}

/** A text area that grows with what's typed, and can hold bold. */
export function TextArea({
  label,
  value,
  onChange,
  target,
  rows = 2,
  className,
  hideLabel = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  target?: string;
  rows?: number;
  className?: string;
  hideLabel?: boolean;
}) {
  const id = useId();
  const ref = useRef<HTMLTextAreaElement | null>(null);
  useAutoHeight(ref, value);
  return (
    <div className={cn("min-w-0", className)} id={target ? fieldId(target) : undefined}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : labelClass}>
        {label}
      </label>
      <BoldableTextarea
        id={id}
        rows={rows}
        value={value}
        onChange={(next) => onChange(next)}
        setRef={(element) => void (ref.current = element)}
        metrics="px-3 py-2 text-sm leading-relaxed"
        className="rounded-lg border border-input bg-background transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50"
      />
      {target && <Hints target={target} />}
    </div>
  );
}

function ListLine({
  value,
  label,
  bold,
  lineRef,
  onChange,
  onKeyDown,
}: {
  value: string;
  label: string;
  bold: boolean;
  lineRef: (element: HTMLTextAreaElement | null) => void;
  onChange: (value: string, caret: number) => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLTextAreaElement>) => void;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  useAutoHeight(ref, value);
  return (
    <div className="flex gap-2">
      <span aria-hidden className="mt-[0.6rem] size-1 shrink-0 rounded-full bg-muted-foreground/70" />
      {bold ? (
        <BoldableTextarea
          rows={1}
          value={value}
          aria-label={label}
          onChange={onChange}
          onKeyDown={onKeyDown}
          setRef={(element) => {
            ref.current = element;
            lineRef(element);
          }}
          metrics="py-0.5 text-sm leading-relaxed"
          className="flex-1"
        />
      ) : (
        <textarea
          ref={(element) => {
            ref.current = element;
            lineRef(element);
          }}
          rows={1}
          value={value}
          aria-label={label}
          onChange={(event) => onChange(event.target.value, event.target.selectionStart)}
          onKeyDown={onKeyDown}
          className="block min-w-0 flex-1 resize-none overflow-hidden bg-transparent py-0.5 text-sm leading-relaxed outline-none"
        />
      )}
    </div>
  );
}

/**
 * A list, one item to a line, in one box, each line with its dot: bullets,
 * links, languages, every list in the CV alike. Enter
 * starts a new item, Backspace at the start of one joins it to the one above,
 * pasted lines become items, the arrow keys move between them and Alt with an
 * arrow moves an item up or down. Each item's problems show under it.
 */
export function ListField<T extends { id: string }>({
  label,
  items,
  text,
  make,
  onChange,
  max,
  hintTarget,
  bold = false,
  hideLabel = false,
  className,
}: {
  label: string;
  items: T[];
  text: (item: T) => string;
  make: (line: string, id: string) => T;
  onChange: (items: T[]) => void;
  max: number;
  /** Where each item's problems are filed, if anywhere. */
  hintTarget?: (item: T) => string;
  /** Whether the items can hold bold: written text can, addresses can't. */
  bold?: boolean;
  hideLabel?: boolean;
  className?: string;
}) {
  const labelId = useId();
  const blankId = useId();
  const lines = useRef(new Map<string, HTMLTextAreaElement>());
  const focus = useRef<{ id: string; at: number } | null>(null);
  // An empty list still shows one line to type into.
  const shown = items.length > 0 ? items : [make("", blankId)];
  const real = (id: string) => (id === blankId ? newId() : id);

  useEffect(() => {
    const target = focus.current;
    if (!target) return;
    const element = lines.current.get(target.id);
    if (!element) return;
    focus.current = null;
    element.focus();
    element.setSelectionRange(target.at, target.at);
  });

  const commit = (next: { id: string; text: string }[], focusOn?: { id: string; at: number }) => {
    const ids = next.map((line) => real(line.id));
    if (focusOn) focus.current = { id: ids[next.findIndex((line) => line.id === focusOn.id)] ?? focusOn.id, at: focusOn.at };
    onChange(next.slice(0, max).map((line, index) => make(line.text, ids[index])));
  };
  const plain = shown.map((item) => ({ id: item.id, text: text(item) }));

  const change = (index: number, value: string, caret: number) => {
    const parts = value.split("\n");
    const next = [...plain];
    if (parts.length === 1) {
      next[index] = { ...next[index], text: value };
      // The blank line becomes a real item: keep the caret in it.
      commit(next, plain[index].id === blankId ? { id: blankId, at: caret } : undefined);
      return;
    }
    // Pasted lines: one item each, the caret at the end of the last.
    const added = parts.slice(1).map((part) => ({ id: newId(), text: part }));
    next.splice(index, 1, { ...next[index], text: parts[0] }, ...added);
    commit(next, { id: added[added.length - 1].id, at: added[added.length - 1].text.length });
  };

  const keyDown = (index: number) => (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const element = event.currentTarget;
    const { selectionStart: start, selectionEnd: end, value } = element;
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (plain.length >= max) return;
      const next = [...plain];
      const added = { id: newId(), text: value.slice(end) };
      next.splice(index, 1, { ...next[index], text: value.slice(0, start) }, added);
      commit(next, { id: added.id, at: 0 });
    } else if (event.key === "Backspace" && start === 0 && end === 0 && index > 0) {
      event.preventDefault();
      const next = [...plain];
      const previous = next[index - 1];
      next.splice(index - 1, 2, { ...previous, text: previous.text + value });
      commit(next, { id: previous.id, at: previous.text.length });
    } else if (event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
      event.preventDefault();
      const to = index + (event.key === "ArrowUp" ? -1 : 1);
      if (to < 0 || to >= plain.length) return;
      const next = [...plain];
      const [line] = next.splice(index, 1);
      next.splice(to, 0, line);
      commit(next, { id: line.id, at: start });
    } else if (event.key === "ArrowUp" && start === 0 && end === 0 && index > 0) {
      event.preventDefault();
      const previous = lines.current.get(plain[index - 1].id);
      previous?.focus();
      previous?.setSelectionRange(previous.value.length, previous.value.length);
    } else if (event.key === "ArrowDown" && start === value.length && index < plain.length - 1) {
      event.preventDefault();
      lines.current.get(plain[index + 1].id)?.focus();
    }
  };

  return (
    <div className={cn("min-w-0", className)}>
      <p id={labelId} className={hideLabel ? "sr-only" : labelClass}>
        {label}
      </p>
      <ul
        aria-labelledby={labelId}
        // A click on the box's padding goes to its last line.
        onMouseDown={(event) => {
          if (event.target !== event.currentTarget) return;
          event.preventDefault();
          const last = lines.current.get(plain[plain.length - 1].id);
          last?.focus();
          last?.setSelectionRange(last.value.length, last.value.length);
        }}
        className="grid cursor-text gap-1 rounded-lg border border-input bg-background px-3 py-1.5 transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50"
      >
        {shown.map((item, index) => (
          <li key={item.id}>
            <ListLine
              value={text(item)}
              label={`${label}, line ${index + 1}`}
              bold={bold}
              lineRef={(element) => {
                if (element) lines.current.set(item.id, element);
                else lines.current.delete(item.id);
              }}
              onChange={(value, caret) => change(index, value, caret)}
              onKeyDown={keyDown(index)}
            />
            {hintTarget && item.id !== blankId && <Hints target={hintTarget(item)} className="mb-1" />}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Move up, move down and remove, for anything in a list, behind one button. */
export function RowMenu({
  label,
  onUp,
  onDown,
  onRemove,
  className,
}: {
  label: string;
  onUp?: () => void;
  onDown?: () => void;
  onRemove: () => void;
  className?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Options for ${label}`}
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors duration-150 outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=open]:bg-muted pointer-coarse:size-11",
          className,
        )}
      >
        <EllipsisIcon className="size-4" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40 rounded-xl p-1.5">
        <DropdownMenuItem className="rounded-lg px-2 py-1.5" disabled={!onUp} onSelect={onUp}>
          Move up
        </DropdownMenuItem>
        <DropdownMenuItem className="rounded-lg px-2 py-1.5" disabled={!onDown} onSelect={onDown}>
          Move down
        </DropdownMenuItem>
        <DropdownMenuItem className="rounded-lg px-2 py-1.5" variant="destructive" onSelect={onRemove}>
          Remove
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Moves an item in a list by one place; out-of-range moves do nothing. */
export function move<T>(list: T[], index: number, by: -1 | 1) {
  const to = index + by;
  if (to < 0 || to >= list.length) return;
  const [item] = list.splice(index, 1);
  list.splice(to, 0, item);
}
