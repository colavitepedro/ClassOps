"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

import { Input, type InputProps } from "./input";

type FkAutocompleteProps = Omit<InputProps, "type" | "list"> & {
  options: string[];
  emptyMessage?: string;
  maxVisibleOptions?: number;
  onValueChange?: (value: string) => void;
};

function normalizeLookupText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function FkAutocomplete({
  options,
  className,
  defaultValue,
  placeholder,
  emptyMessage = "Nenhuma opcao encontrada.",
  maxVisibleOptions = 8,
  onValueChange,
  onChange,
  onFocus,
  onBlur,
  onKeyDown,
  ...props
}: FkAutocompleteProps) {
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const [isOpen, setIsOpen] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(-1);
  const [value, setValue] = React.useState(String(defaultValue ?? ""));

  const filteredOptions = React.useMemo(() => {
    const normalizedQuery = normalizeLookupText(value.trim());
    const ranked = normalizedQuery
      ? options.filter((option) => normalizeLookupText(option).includes(normalizedQuery))
      : options;

    return ranked.slice(0, maxVisibleOptions);
  }, [maxVisibleOptions, options, value]);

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

  const selectOption = React.useCallback(
    (option: string) => {
      setValue(option);
      onValueChange?.(option);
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
              Math.min(current + 1, Math.max(filteredOptions.length - 1, 0)),
            );
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActiveIndex((current) => Math.max(current - 1, 0));
          } else if (event.key === "Enter" && isOpen && filteredOptions.length > 0) {
            event.preventDefault();
            const selected = filteredOptions[activeIndex >= 0 ? activeIndex : 0];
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
          {filteredOptions.length > 0 ? (
            <ul className="max-h-64 overflow-auto p-1">
              {filteredOptions.map((option, index) => {
                const isActive = index === activeIndex;

                return (
                  <li key={`${option}-${index}`}>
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
                      {option}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-3 py-2 text-xs text-[color:var(--color-muted)]">{emptyMessage}</p>
          )}
        </div>
      ) : null}
    </div>
  );
}

