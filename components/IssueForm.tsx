"use client";

import { useState } from "react";
import { CATEGORY_NAMES, CategoryName } from "@/lib/categories";
import { Address } from "@/lib/address";
import { posthog } from "@/lib/posthog";
import { NeighborReport, TITLE_SUGGESTIONS } from "@/lib/reports";

interface Props {
  building: Address;
  onSaved: (report: NeighborReport | null) => void;
  onDone: () => void;
}

export default function IssueForm({ building, onSaved, onDone }: Props) {
  const [selectedCategory, setSelectedCategory] = useState<CategoryName | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [website, setWebsite] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [titleMissing, setTitleMissing] = useState(false);
  const [waiting, setWaiting] = useState(false);

  const suggestions = selectedCategory ? TITLE_SUGGESTIONS[selectedCategory] : [];
  const filteredSuggestions = title
    ? suggestions.filter((s) => s.toLowerCase().includes(title.toLowerCase()))
    : suggestions;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCategory || saving) return;
    if (!title.trim()) {
      setTitleMissing(true);
      document.getElementById("issue-title")?.focus();
      return;
    }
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
      });
      setWaiting(!data.report);
      onSaved(data.report ?? null);
      setSubmitted(true);
    } catch {
      setError("Your report was not saved. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  if (submitted) {
    return (
      <div role="status" className="report-saved">
        <p className="form-label">Report saved</p>
        <p>{waiting ? "It will appear on this page after a quick review." : "Neighbors can now see it on this page. Anything you wrote yourself appears after a quick review."}</p>
        <p><b>This did not go to the city.</b> For no heat, no hot water or anything urgent, <a href="tel:311">call 311</a> too.</p>
        <button type="button" className="report-button" onClick={onDone}>Done</button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="issue-form">
      <div role="group" aria-labelledby="category-label">
        <p id="category-label" className="form-label">What is wrong?</p>
        <div className="choices">
          {CATEGORY_NAMES.map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={selectedCategory === cat}
              onClick={() => { setSelectedCategory(cat); setTitle(""); setTitleMissing(false); posthog.capture("issue_category_selected", { category: cat }); }}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {selectedCategory && (
        <>
      <div className="relative">
        <label className="form-label" htmlFor="issue-title">Title</label>
        {titleMissing && <p id="title-missing" role="alert" className="field-error">Add a title, or pick one from the list.</p>}
        <input
          id="issue-title"
          type="text"
          value={title}
          onChange={(e) => { setTitle(e.target.value); setTitleMissing(false); setShowSuggestions(true); }}
          onFocus={() => setShowSuggestions(true)}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
          placeholder="Describe the issue briefly"
          maxLength={80}
          aria-invalid={titleMissing}
          aria-describedby={titleMissing ? "title-missing" : undefined}
          autoComplete="off"
          className="field"
        />
        {showSuggestions && filteredSuggestions.length > 0 && (
          <ul className="menu">
            {filteredSuggestions.map((s) => (
              <li key={s}>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { setTitle(s); setTitleMissing(false); setShowSuggestions(false); }}>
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

      <p className="muted small">Reports are public on BuildingPulse and do not go to the city. Only report what you saw yourself. Leave out names, apartment numbers and phone numbers. By submitting, you agree to the <a className="link" href="/about#reports" target="_blank">report rules</a>.</p>
      {error && <p role="alert">{error}</p>}

      <button type="submit" disabled={saving} className="report-button">{saving ? "Saving" : "Submit report"}</button>
        </>
      )}
    </form>
  );
}
