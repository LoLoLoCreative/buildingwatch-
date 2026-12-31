"use client";

import { useState } from "react";
import { CATEGORY_NAMES, CategoryName } from "@/lib/categories";
import { posthog } from "@/lib/posthog";

const TITLE_SUGGESTIONS: Record<CategoryName, string[]> = {
  "Pests": ["Cockroaches in kitchen", "Mice in apartment", "Bed bugs on mattress", "Rat sightings in hallway"],
  "Heating & Cooling": ["No heat in winter", "No hot water", "Broken radiator", "Boiler not working"],
  "Plumbing & Water": ["Leaking pipe under sink", "Clogged drain", "No water pressure", "Toilet not flushing"],
  "Mold & Air Quality": ["Mold on bathroom walls", "Mildew smell in bedroom", "Poor ventilation in unit"],
  "Safety & Building Condition": ["Broken front door lock", "Cracked ceiling", "Peeling lead paint", "No smoke detector"],
  "Appliances & Fixtures": ["Broken stove burner", "Faulty electrical outlet", "Refrigerator not cooling"],
  "Noise & Neighbors": ["Loud music late at night", "Disruptive neighbor above", "Weekend construction noise"],
  "Management & Response": ["Landlord not responding", "Illegal entry by super", "Harassment from building owner"],
};

interface Props {
  address?: string;
}

export default function IssueForm({ address }: Props) {
  const [selectedCategory, setSelectedCategory] = useState<CategoryName | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [email, setEmail] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const suggestions = selectedCategory ? TITLE_SUGGESTIONS[selectedCategory] : [];
  const filteredSuggestions = title
    ? suggestions.filter((s) => s.toLowerCase().includes(title.toLowerCase()))
    : suggestions;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCategory || !title) return;
    posthog.capture("issue_reported", {
      category: selectedCategory,
      title,
      has_description: description.trim().length > 0,
      has_email: email.trim().length > 0,
      address,
    });
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <div role="status">
        <p className="form-label">Report received</p>
        <p className="muted">Thank you for reporting an issue{address ? ` about ${address}` : ""}.</p>
        <button
          type="button"
          className="text-button"
          onClick={() => {
            setSubmitted(false);
            setTitle("");
            setDescription("");
            setEmail("");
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
          placeholder="When it started, how severe, anything else useful"
          className="field"
        />
      </div>

      <div>
        <label className="form-label" htmlFor="issue-email">Email, optional, for updates</label>
        <input
          id="issue-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="field"
        />
      </div>

      <button type="submit" disabled={!selectedCategory || !title} className="primary">Submit report</button>
    </form>
  );
}
