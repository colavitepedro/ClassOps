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
  emptyMessage?: string;
  loadingMessage?: string;
  maxVisibleOptions?: number;
  minQueryLength?: number;
  onValueChange?: (value: string) => void;
  onSelectionChange?: (selection: {
    id: string | null;
    label: string;
  }) => void;
  hiddenInputName?: string;
  selectedId?: string | number | null;
  selectedLabel?: string | null;
  fetchSuggestions?: (
    query: string,
    signal: AbortSignal,
  ) => Promise<FkAutocompleteSuggestion[]>;
  lookupEndpoint?: string;
  lookupParams?: LookupParams;
};

function normalizeLookupText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function parseTokenId(value: string | null | undefined) {
  const raw = String(value ?? "").trim();
  if (!raw) {
    return null;
  }

  const match = raw.match(/#\s*(\d+)/);
  if (!match) {
    return null;
  }

  const parsed = Number(match[1]);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }

  return String(parsed);
}

function buildRemoteUrl(endpoint: string, query: string, params: LookupParams) {
  const search = new URLSearchParams();
  search.set("q", query);

  Object.entries(params).forEach(([key, value]) => {
    if (value === null || value === undefined || value === "") {
      return;
    }

    search.set(key, String(value));
  });

  return `${endpoint}?${search.toString()}`;
}

export function FkAutocomplete({
  options = [],
  className,
  defaultValue,
  placeholder,
  emptyMessage = "Nenhuma opcao encontrada.",
  loadingMessage = "Buscando opcoes...",
  maxVisibleOptions = 8,
  minQueryLength = 0,
  onValueChange,
  onSelectionChange,
  onChange,
  onFocus,
  onBlur,
  onKeyDown,
  hiddenInputName,
  selectedId,
  selectedLabel,
  fetchSuggestions,
  lookupEndpoint,
  lookupParams,
  ...props
}: FkAutocompleteProps) {
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);
  const cacheRef = React.useRef(new Map<string, FkAutocompleteSuggestion[]>());
  const isRemote = Boolean(fetchSuggestions || lookupEndpoint);
  const initialLabel = String(selectedLabel ?? defaultValue ?? "");
  const initialSelectedId =
    selectedId !== null && selectedId !== undefined && String(selectedId).trim().length > 0
      ? String(selectedId)
      : parseTokenId(initialLabel);
  const [isOpen, setIsOpen] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(-1);
  const [value, setValue] = React.useState(initialLabel);
  const [selectedHiddenValue, setSelectedHiddenValue] = React.useState<string | null>(
    initialSelectedId,
  );
  const [remoteSuggestions, setRemoteSuggestions] = React.useState<
    FkAutocompleteSuggestion[]
  >([]);
  const deferredQuery = React.useDeferredValue(value);
  const stableLookupParams = React.useMemo(
    () => JSON.stringify(lookupParams ?? {}),
    [lookupParams],
  );

  const staticSuggestions = React.useMemo(() => {
    const normalizedQuery = normalizeLookupText(deferredQuery.trim());
    const ranked = normalizedQuery
      ? options.filter((option) => normalizeLookupText(option).includes(normalizedQuery))
      : options;

    return ranked.slice(0, maxVisibleOptions).map((option) => ({
      id: option,
      label: option,
      meta: null,
    }));
  }, [deferredQuery, maxVisibleOptions, options]);

  const suggestions = isRemote ? remoteSuggestions : staticSuggestions;

  const loadRemoteSuggestions = React.useEffectEvent(
    async (query: string, signal: AbortSignal) => {
      const params = (lookupParams ?? {}) as LookupParams;
      const cacheKey = `${stableLookupParams}::${query}`;
      const cached = cacheRef.current.get(cacheKey);

      if (cached) {
        React.startTransition(() => {
          setRemoteSuggestions(cached);
          setActiveIndex(cached.length > 0 ? 0 : -1);
        });
        return;
      }

      let nextSuggestions: FkAutocompleteSuggestion[] = [];

      if (fetchSuggestions) {
        nextSuggestions = await fetchSuggestions(query, signal);
      } else if (lookupEndpoint) {
        const response = await fetch(buildRemoteUrl(lookupEndpoint, query, params), {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          signal,
        });

        if (!response.ok) {
          throw new Error(`Lookup failed with status ${response.status}`);
        }

        const payload = (await response.json()) as {
          items?: FkAutocompleteSuggestion[];
        };

        nextSuggestions = payload.items ?? [];
      }

      const limited = nextSuggestions.slice(0, maxVisibleOptions);
      cacheRef.current.set(cacheKey, limited);
      React.startTransition(() => {
        setRemoteSuggestions(limited);
        setActiveIndex(limited.length > 0 ? 0 : -1);
      });
    },
  );

  React.useEffect(() => {
    const nextLabel = String(selectedLabel ?? defaultValue ?? "");
    const nextId =
      selectedId !== null && selectedId !== undefined && String(selectedId).trim().length > 0
        ? String(selectedId)
        : parseTokenId(nextLabel);

    setValue(nextLabel);
    setSelectedHiddenValue(nextId);
  }, [defaultValue, selectedId, selectedLabel]);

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
    if (!isRemote || !isOpen) {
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

    const timeoutId = window.setTimeout(async () => {
      setIsLoading(true);

      try {
        await loadRemoteSuggestions(query, controller.signal);
      } catch (error) {
        if ((error as Error).name !== "AbortError") {
          React.startTransition(() => {
            setRemoteSuggestions([]);
            setActiveIndex(-1);
          });
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }, 200);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [
    deferredQuery,
    isOpen,
    isRemote,
    loadRemoteSuggestions,
    maxVisibleOptions,
    minQueryLength,
    stableLookupParams,
  ]);

  const selectOption = React.useCallback(
    (option: FkAutocompleteSuggestion) => {
      const nextId = String(option.id);

      setValue(option.label);
      setSelectedHiddenValue(nextId);
      onValueChange?.(option.label);
      onSelectionChange?.({
        id: nextId,
        label: option.label,
      });
      setIsOpen(false);
      setActiveIndex(-1);
    },
    [onSelectionChange, onValueChange],
  );

  return (
    <div ref={rootRef} className="relative">
      {hiddenInputName ? (
        <input
          type="hidden"
          name={hiddenInputName}
          value={selectedHiddenValue ?? ""}
          readOnly
        />
      ) : null}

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
          const nextValue = event.target.value;

          setValue(nextValue);
          if (selectedHiddenValue) {
            setSelectedHiddenValue(null);
          }
          onValueChange?.(nextValue);
          onSelectionChange?.({
            id: null,
            label: nextValue,
          });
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
          } else if (event.key === "Enter" && isOpen && suggestions.length > 0) {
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
