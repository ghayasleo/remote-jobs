"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Popover } from "radix-ui";
import { CheckIcon, ChevronDownIcon, SearchIcon } from "lucide-react";
import { formatCount } from "@/lib/faq";
import { cn } from "@/lib/utils";

export type PickerOption = { value: string; label: string; count: number; hint?: string };

/**
 * One choosable word in the hero's sentence: the word itself (underlined,
 * with a chevron) opens a list of options with their counts. Long lists get a
 * search box. Arrows, Home and End move, Enter picks, Escape closes, and on a
 * list without search, typing a letter jumps to it.
 */
export function SentencePicker({
  label,
  word,
  value,
  options,
  onChange,
  searchLabel,
}: {
  /** What is being chosen, for screen readers ("Kind of work"). */
  label: string;
  /** The word shown in the sentence. */
  word: string;
  value: string;
  options: PickerOption[];
  onChange: (value: string) => void;
  /** Placeholder for a search box; without one, the list has none. */
  searchLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const list = useRef<HTMLUListElement>(null);
  const search = useRef<HTMLInputElement>(null);

  const shown = useMemo(() => {
    const words = query.trim().toLowerCase();
    return words ? options.filter((option) => option.label.toLowerCase().includes(words)) : options;
  }, [options, query]);

  const toggle = (next: boolean) => {
    setOpen(next);
    if (next) {
      setQuery("");
      setActive(Math.max(0, options.findIndex((option) => option.value === value)));
    }
  };

  useEffect(() => {
    if (open) list.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open, shown]);

  const choose = (option: PickerOption | undefined) => {
    if (!option) return;
    onChange(option.value);
    setOpen(false);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const last = shown.length - 1;
    if (event.key === "ArrowDown") setActive((index) => Math.min(last, index + 1));
    else if (event.key === "ArrowUp") setActive((index) => Math.max(0, index - 1));
    else if (event.key === "Home") setActive(0);
    else if (event.key === "End") setActive(last);
    else if (event.key === "Enter") choose(shown[active]);
    else if (!searchLabel && event.key.length === 1) {
      const found = shown.findIndex((option) => option.label.toLowerCase().startsWith(event.key.toLowerCase()));
      if (found !== -1) setActive(found);
      return;
    } else return;
    event.preventDefault();
  };

  const optionId = (index: number) => `${listId}-${index}`;

  return (
    <Popover.Root open={open} onOpenChange={toggle}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={`${label}: ${word}`}
          aria-haspopup="listbox"
          className="group/pick inline-flex cursor-pointer items-baseline gap-[0.12em] text-foreground underline decoration-primary decoration-[0.09em] underline-offset-[0.2em] outline-none transition-colors duration-150 hover:text-primary data-[state=open]:text-primary"
        >
          {word}
          <ChevronDownIcon
            className="size-[0.62em] shrink-0 translate-y-[0.06em] self-center text-primary transition-transform duration-300 ease-out group-data-[state=open]/pick:rotate-180"
            strokeWidth={2.6}
            aria-hidden
          />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={12}
          collisionPadding={16}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (searchLabel ? search.current : list.current)?.focus();
          }}
          onKeyDown={onKeyDown}
          className="z-50 w-[min(19rem,calc(100vw-2rem))] origin-(--radix-popover-content-transform-origin) overflow-hidden rounded-2xl bg-popover text-left text-base font-normal tracking-normal text-popover-foreground shadow-[0_1px_2px_rgb(0_0_0/0.06),0_24px_48px_-16px_rgb(0_0_0/0.25)] ring-1 ring-foreground/10 duration-150 data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          {searchLabel && (
            <label className="flex items-center gap-2 border-b px-3.5">
              <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="sr-only">{searchLabel}</span>
              <input
                ref={search}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActive(0);
                }}
                placeholder={searchLabel}
                role="combobox"
                aria-expanded={open}
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={shown[active] ? optionId(active) : undefined}
                autoComplete="off"
                className="h-12 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground"
              />
            </label>
          )}
          <ul
            ref={list}
            id={listId}
            role="listbox"
            aria-label={label}
            tabIndex={-1}
            aria-activedescendant={!searchLabel && shown[active] ? optionId(active) : undefined}
            className="max-h-[min(20rem,50dvh)] overflow-y-auto overscroll-contain p-1.5 outline-none"
          >
            {shown.map((option, index) => {
              const selected = option.value === value;
              return (
                <li
                  key={option.value || "any"}
                  id={optionId(index)}
                  role="option"
                  aria-selected={selected}
                  data-index={index}
                  data-active={index === active || undefined}
                  onPointerMove={() => setActive(index)}
                  onClick={() => choose(option)}
                  className="flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm transition-colors duration-100 data-[active]:bg-muted pointer-coarse:py-3"
                >
                  <CheckIcon className={cn("size-4 shrink-0 text-primary", !selected && "invisible")} aria-hidden />
                  <span className="min-w-0 flex-1 truncate">
                    <span className={cn(selected && "font-semibold")}>{option.label}</span>
                    {option.hint && <span className="ml-1.5 text-xs text-muted-foreground">{option.hint}</span>}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">{formatCount(option.count)}</span>
                </li>
              );
            })}
            {shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted-foreground">Nothing matches “{query}”.</li>}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
