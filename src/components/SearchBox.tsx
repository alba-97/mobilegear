"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useDebounce } from "../hooks/useDebounce";
import { loadHistory, saveSearch, clearHistory } from "../utils/searchHistory";

interface Suggestion {
  id: number;
  name: string;
  price: number;
  category: string;
  img: string;
}

const SearchBox: React.FC<{
  className?: string;
  inputTestId?: string;
  /** Called after a submit navigates away (lets the mobile panel close). */
  onNavigate?: () => void;
}> = ({
  className = "relative hidden md:block w-64",
  inputTestId = "navbar-search",
  onNavigate,
}) => {
  const router = useRouter();
  const [term, setTerm] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const debouncedTerm = useDebounce(term, 300);

  useEffect(() => {
    setMounted(true);
    setHistory(loadHistory());
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (debouncedTerm.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    let cancelled = false;
    fetch(`/api/products/suggest?q=${encodeURIComponent(debouncedTerm.trim())}`)
      .then((res) => res.json())
      .then((data: { suggestions?: Suggestion[] }) => {
        if (!cancelled) setSuggestions(data.suggestions ?? []);
      })
      .catch(() => {
        if (!cancelled) setSuggestions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedTerm]);

  const submit = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setHistory(saveSearch(trimmed));
    setOpen(false);
    setSuggestions([]);
    router.push(`/products?searchTerm=${encodeURIComponent(trimmed)}&page=1`);
    onNavigate?.();
  };

  const showDropdown =
    open && (suggestions.length > 0 || (mounted && history.length > 0 && term.trim() === ""));

  return (
    <div ref={boxRef} className={className}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(term);
        }}
      >
        <input
          data-test={inputTestId}
          type="text"
          value={term}
          onChange={(e) => {
            setTerm(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="Search products..."
          className="w-full bg-[#09090F] border border-[#252535] text-[#F0EEFF] rounded-lg px-4 py-2 font-body text-sm focus:outline-none focus:border-[#FF4500] transition-colors placeholder-[#3A3A4A]"
        />
      </form>
      {showDropdown && (
        <div
          data-test="search-dropdown"
          className="absolute left-0 right-0 mt-2 bg-[#1E1E2C] border border-[#252535] rounded-xl shadow-xl py-1 z-50 overflow-hidden max-h-80 overflow-y-auto"
        >
          {suggestions.map((item) => (
            <Link
              key={item.id}
              data-test="search-suggestion"
              href={`/products/${item.id}`}
              onClick={() => {
                setHistory(saveSearch(item.name));
                setOpen(false);
              }}
              className="flex justify-between items-center px-4 py-2.5 text-sm hover:bg-[#252535] transition-colors"
            >
              <span className="text-[#F0EEFF] font-body line-clamp-1">{item.name}</span>
              <span className="text-[#FF4500] font-body font-semibold ml-3">
                ${item.price.toFixed(2)}
              </span>
            </Link>
          ))}
          {suggestions.length === 0 && mounted && history.length > 0 && term.trim() === "" && (
            <>
              <p className="px-4 pt-2 pb-1 text-[#9B9BAD] font-body text-xs uppercase tracking-widest">
                Recent
              </p>
              {history.map((entry) => (
                <button
                  key={entry}
                  data-test="search-history-item"
                  type="button"
                  onClick={() => {
                    setTerm(entry);
                    submit(entry);
                  }}
                  className="block w-full text-left px-4 py-2 text-sm text-[#9B9BAD] hover:text-[#F0EEFF] hover:bg-[#252535] font-body transition-colors"
                >
                  {entry}
                </button>
              ))}
              <button
                data-test="search-history-clear"
                type="button"
                onClick={() => {
                  clearHistory();
                  setHistory([]);
                }}
                className="block w-full text-left px-4 py-2 text-xs text-[#FF4500] hover:bg-[#252535] font-body transition-colors"
              >
                Clear history
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default SearchBox;
