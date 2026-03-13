"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

import { Input, type InputProps } from "./input";

export type FkAutocompleteSuggestion = {
  id: number | string;
  label: string;
  meta?: string | null;
};

type LookupParams = Record<
  string,
  string | number | boolean | null | undefined
>;

type FkAutocompleteProps = Omit<InputProps, "type" | "list" | "value"> & {
  options?: string[];
  lookupEndpoint?: string;
  lookupParams?: LookupParams;
  emptyMessage?: string;
  loadingMessage?: string;
  maxVisibleOptions?: number;
  minQueryLength?: number;
  onValueChange?: (value: string) => void;
};

function normalizeLookupText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function FkAutocomplete({
  options = [],
  className,
  defaultValue,
  placeholder,
  lookupEndpoint,
  lookupParams,
  emptyMessage = "Nenhuma opção encontrada.",
  loadingMessage = "Buscando opções...",
  maxVisibleOptions = 8,
  minQueryLength = 0,
  onValueChange,
  onChange,
  onFocus,
  onBlur,
  onKeyDown,
  ...props
}: FkAutocompleteProps) {
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);
  const cacheRef = React.useRef(new Map<string, FkAutocompleteSuggestion[]>());
  const isRemote = Boolean(lookupEndpoint);
  const [isOpen, setIsOpen] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(-1);
  const [value, setValue] = React.useState(String(defaultValue ?? ""));
  const [remoteSuggestions, setRemoteSuggestions] = React.useState<
    FkAutocompleteSuggestion[]
  >([]);

  const deferredQuery = React.useDeferredValue(value);
  const serializedLookupParams = React.useMemo(
    () => JSON.stringify(lookupParams ?? {}),
    [lookupParams],
  );

  const filteredOptions = React.useMemo<FkAutocompleteSuggestion[]>(() => {
    const normalizedQuery = normalizeLookupText(deferredQuery.trim());
    const ranked = normalizedQuery
      ? options.filter((option) =>
          normalizeLookupText(option).includes(normalizedQuery),
        )
      : options;

    return ranked.slice(0, maxVisibleOptions).map((option) => ({
      id: option,
      label: option,
      meta: null,
    }));
  }, [deferredQuery, maxVisibleOptions, options]);

  const suggestions = isRemote ? remoteSuggestions : filteredOptions;

  React.useEffect(() => {
    setValue(String(defaultValue ?? ""));
  }, [defaultValue]);

  React.useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current) {
        return;
      }
      if (rootRef.current.contains(event.target as Node)) {
        return;
      }
      setIsOpen(false);
      setActiveIndex(-1);
    };

    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  React.useEffect(() => {
    if (!isRemote || !isOpen || !lookupEndpoint) {
      return;
    }

    const query = deferredQuery.trim();
    if (query.length > 0 && query.length < minQueryLength) {
      setRemoteSuggestions([]);
      setActiveIndex(-1);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const params = new URLSearchParams();
    params.set("q", query);

    Object.entries(lookupParams ?? {}).forEach(([key, currentValue]) => {
      if (
        currentValue === null ||
        currentValue === undefined ||
        String(currentValue).trim().length === 0
      ) {
        return;
      }

      params.set(key, String(currentValue));
    });

    const cacheKey = `${serializedLookupParams}::${query}`;
    const cached = cacheRef.current.get(cacheKey);

    if (cached) {
      setRemoteSuggestions(cached);
      setActiveIndex(cached.length > 0 ? 0 : -1);
      return;
    }

    const timeoutId = window.setTimeout(async () => {
      setIsLoading(true);

      try {
        const response = await fetch(`${lookupEndpoint}?${params.toString()}`, {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`Lookup failed with status ${response.status}`);
        }

        const payload = (await response.json()) as {
          items?: FkAutocompleteSuggestion[];
        };

        const nextSuggestions = (payload.items ?? []).slice(
          0,
          maxVisibleOptions,
        );
        cacheRef.current.set(cacheKey, nextSuggestions);
        setRemoteSuggestions(nextSuggestions);
        setActiveIndex(nextSuggestions.length > 0 ? 0 : -1);
      } catch (error) {
        if ((error as Error).name !== "AbortError") {
          setRemoteSuggestions([]);
          setActiveIndex(-1);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }, 180);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [
    deferredQuery,
    isOpen,
    isRemote,
    lookupEndpoint,
    lookupParams,
    maxVisibleOptions,
    minQueryLength,
    serializedLookupParams,
  ]);

  const selectOption = React.useCallback(
    (option: FkAutocompleteSuggestion) => {
      setValue(option.label);
      onValueChange?.(option.label);
      setIsOpen(false);
      setActiveIndex(-1);
    },
    [onValueChange],
  );

  return (
    <div ref={rootRef} className="relative">
      <Input
        {...props}
        value={value}
        autoComplete="off"
        placeholder={placeholder}
        className={cn("pr-10", className)}
        onFocus={(event) => {
          setIsOpen(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setIsOpen(false);
          setActiveIndex(-1);
          onBlur?.(event);
        }}
        onChange={(event) => {
          setValue(event.target.value);
          onValueChange?.(event.target.value);
          setIsOpen(true);
          setActiveIndex(-1);
          onChange?.(event);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setIsOpen(true);
            setActiveIndex((current) =>
              Math.min(current + 1, Math.max(suggestions.length - 1, 0)),
            );
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActiveIndex((current) => Math.max(current - 1, 0));
          } else if (
            event.key === "Enter" &&
            isOpen &&
            suggestions.length > 0
          ) {
            event.preventDefault();
            const selected = suggestions[activeIndex >= 0 ? activeIndex : 0];
            if (selected) {
              selectOption(selected);
            }
          } else if (event.key === "Escape") {
            setIsOpen(false);
            setActiveIndex(-1);
          }

          onKeyDown?.(event);
        }}
      />

      {isOpen ? (
        <div className="absolute z-30 mt-1 w-full overflow-hidden rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] shadow-xl">
          {isLoading ? (
            <p className="px-3 py-2 text-xs text-[color:var(--color-muted)]">
              {loadingMessage}
            </p>
          ) : suggestions.length > 0 ? (
            <ul className="max-h-64 overflow-auto p-1">
              {suggestions.map((option, index) => {
                const isActive = index === activeIndex;

                return (
                  <li key={`${option.id}-${index}`}>
                    <button
                      type="button"
                      className={cn(
                        "w-full rounded-[calc(var(--radius-lg)-4px)] px-3 py-2 text-left text-sm text-[color:var(--color-fg)] transition",
                        isActive
                          ? "bg-[color:var(--color-accent)]/12 text-[color:var(--color-accent)]"
                          : "hover:bg-[color:var(--color-surface-muted)]",
                      )}
                      onMouseDown={(event) => {
                        event.preventDefault();
                        selectOption(option);
                      }}
                      onMouseEnter={() => setActiveIndex(index)}
                    >
                      <span className="block font-medium">{option.label}</span>
                      {option.meta ? (
                        <span className="mt-1 block text-[11px] text-[color:var(--color-muted)]">
                          {option.meta}
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-3 py-2 text-xs text-[color:var(--color-muted)]">
              {emptyMessage}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
