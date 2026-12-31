"use client";

import { useEffect, useRef, useState } from "react";
import { Address, displayStreet, normalizeStreet, parseTyped } from "@/lib/address";

async function fetchSuggestions(q: string, signal?: AbortSignal): Promise<Address[]> {
  const res = await fetch(`/api/suggest?q=${encodeURIComponent(q)}`, { signal });
  if (!res.ok) throw new Error("suggest failed");
  return (await res.json()).items ?? [];
}

export default function AddressSearch({ onSelect }: { onSelect: (a: Address, typed: string) => void }) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<Address[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const latest = useRef(query);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    latest.current = query;
    const q = query.trim();
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      if (q.length < 3) { setItems([]); return; }
      try {
        setItems(await fetchSuggestions(q, controller.signal));
        setActive(-1);
      } catch {
        // Typing goes on without suggestions. Submitting tells the person if the lookup is down.
      }
    }, 180);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);

  function choose(a: Address) {
    setOpen(false);
    setMessage(null);
    onSelect(a, query);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (open && active >= 0 && items[active]) return choose(items[active]);

    const typed = parseTyped(query);
    if (!typed) return setMessage("Enter a house number and street, such as 280 Riverside Dr.");
    setBusy(true);
    try {
      const found = await fetchSuggestions(query.trim());
      if (latest.current !== query) return;
      const exact = found.filter((a) => a.housenumber === typed.housenumber && normalizeStreet(a.street) === typed.street && (!typed.borough || a.borough === typed.borough));
      if (exact.length === 1) return choose(exact[0]);
      setItems(exact.length ? exact : found);
      input.current?.focus();
      setOpen(true);
      setActive(-1);
      if (exact.length) setMessage("That address is in more than one borough. Choose yours from the list.");
      else setMessage(found.length ? "No exact match. Choose the closest address from the list." : "No New York City address matches that. Check the number and street.");
    } catch {
      if (typed.borough) return choose({ ...typed, borough: typed.borough });
      setMessage("Address lookup is not working right now. Add the borough, such as 280 Riverside Dr, Manhattan.");
    } finally {
      setBusy(false);
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") setOpen(false);
    if ((e.key !== "ArrowDown" && e.key !== "ArrowUp") || !items.length) return;
    e.preventDefault();
    setOpen(true);
    setActive((i) => (e.key === "ArrowDown" ? (i + 1) % items.length : i <= 0 ? items.length - 1 : i - 1));
  }

  const showMenu = open && items.length > 0;

  return (
    <form onSubmit={submit} className="search">
      <div className="search-box">
        <input
          ref={input}
          type="text"
          role="combobox"
          aria-label="Address"
          aria-expanded={showMenu}
          aria-controls="address-options"
          aria-autocomplete="list"
          aria-activedescendant={showMenu && active >= 0 ? `address-${active}` : undefined}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); setMessage(null); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={onKeyDown}
          placeholder="Enter an address"
          autoComplete="off"
        />
        <button type="submit" className="primary" disabled={busy} onMouseDown={(e) => e.preventDefault()}>Search</button>
        {showMenu && (
          <div className="menu">
          {message && <p className="menu-note">{message}</p>}
          <ul role="listbox" id="address-options" aria-label="Matching addresses">
            {items.map((a, i) => (
              <li
                key={`${a.housenumber}${a.street}${a.borough}`}
                id={`address-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(a)}
              >
                <span>{a.housenumber} {displayStreet(a.street)}</span>
                <span className="muted">{a.borough}</span>
              </li>
            ))}
          </ul>
          </div>
        )}
      </div>
      <p className="search-message" role="status">{message}</p>
    </form>
  );
}
