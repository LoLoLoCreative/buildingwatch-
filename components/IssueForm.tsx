"use client";

import { useState } from "react";
import { CATEGORY_NAMES, CategoryName } from "@/lib/categories";
import { Address } from "@/lib/address";
import { posthog } from "@/lib/posthog";
import { NeighborReport, TITLE_SUGGESTIONS } from "@/lib/reports";

interface Props {
  building: Address;
  address: string;
  onSaved: (report: NeighborReport) => void;
}

export default function IssueForm({ building, address, onSaved }: Props) {
  const [selectedCategory, setSelectedCategory] = useState<CategoryName | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [website, setWebsite] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const suggestions = selectedCategory ? TITLE_SUGGESTIONS[selectedCategory] : [];
  const filteredSuggestions = title
    ? suggestions.filter((s) => s.toLowerCase().includes(title.toLowerCase()))
    : suggestions;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCategory || !title.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...building, category: selectedCategory, title, description, website }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Your report was not saved. Try again in a minute.");
        return;
      }
      posthog.capture("issue_reported", {
        category: selectedCategory,
        has_description: description.trim().length > 0,
        address,
      });
      if (data.report) onSaved(data.report);
      setSubmitted(true);
    } catch {
      setError("Your report was not saved. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  if (submitted) {
    return (
      <div role="status">
        <p className="form-label">Report saved</p>
        <p className="muted">It now shows on this page. Anything you wrote yourself appears after a quick review.</p>
        <button
          type="button"
          className="text-button"
          onClick={() => {
            setSubmitted(false);
            setTitle("");
            setDescription("");
            setSelectedCategory(null);
          }}
        >
          Submit another
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="issue-form">
      <div role="group" aria-labelledby="category-label">
        <p id="category-label" className="form-label">What is it about?</p>
        <div className="choices">
          {CATEGORY_NAMES.map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={selectedCategory === cat}
              onClick={() => { setSelectedCategory(cat); setTitle(""); posthog.capture("issue_category_selected", { category: cat, address }); }}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="relative">
        <label className="form-label" htmlFor="issue-title">Title</label>
        <input
          id="issue-title"
          type="text"
          value={title}
          onChange={(e) => { setTitle(e.target.value); setShowSuggestions(true); }}
          onFocus={() => setShowSuggestions(true)}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
          placeholder={selectedCategory ? "Describe the issue briefly" : "Choose a category first"}
          disabled={!selectedCategory}
          maxLength={80}
          autoComplete="off"
          className="field"
        />
        {showSuggestions && filteredSuggestions.length > 0 && (
          <ul className="menu">
            {filteredSuggestions.map((s) => (
              <li key={s}>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { setTitle(s); setShowSuggestions(false); }}>
                  {s}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <label className="form-label" htmlFor="issue-description">Description</label>
        <textarea
          id="issue-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          maxLength={1000}
          placeholder="When it started, how severe, anything else useful"
          className="field"
        />
      </div>

      {/* Hidden from people. Bots fill it in, and the server drops those reports. */}
      <div className="trap" aria-hidden="true">
        <label htmlFor="issue-website">Website</label>
        <input id="issue-website" type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>

      <p className="muted small">Reports are public and not verified. Leave out names, apartment numbers and phone numbers.</p>
      {error && <p role="alert">{error}</p>}

      <button type="submit" disabled={!selectedCategory || !title.trim() || saving} className="primary">{saving ? "Saving" : "Submit report"}</button>
    </form>
  );
}
