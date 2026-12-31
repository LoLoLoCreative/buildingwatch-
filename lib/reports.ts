import { CategoryName } from "@/lib/categories";

export type NeighborReport = {
  id: string;
  created_at: string;
  category: CategoryName;
  /** Missing while text the neighbor typed is waiting for review. */
  title: string | null;
  description: string | null;
};

/** Ready-made titles. A report that uses one shows its title right away. */
export const TITLE_SUGGESTIONS: Record<CategoryName, string[]> = {
  "Pests": ["Cockroaches in kitchen", "Mice in apartment", "Bed bugs on mattress", "Rat sightings in hallway"],
  "Heating & Cooling": ["No heat in winter", "No hot water", "Broken radiator", "Boiler not working"],
  "Plumbing & Water": ["Leaking pipe under sink", "Clogged drain", "No water pressure", "Toilet not flushing"],
  "Mold & Air Quality": ["Mold on bathroom walls", "Mildew smell in bedroom", "Poor ventilation in unit"],
  "Safety & Building Condition": ["Broken front door lock", "Cracked ceiling", "Peeling lead paint", "No smoke detector"],
  "Appliances & Fixtures": ["Broken stove burner", "Faulty electrical outlet", "Refrigerator not cooling"],
  "Noise & Neighbors": ["Loud music late at night", "Disruptive neighbor above", "Weekend construction noise"],
  "Management & Response": ["Landlord not responding", "Illegal entry by super", "Harassment from building owner"],
};

/** Ready-made titles that accuse a person. A look first, then they show. */
const REVIEW_FIRST = ["Disruptive neighbor above", "Illegal entry by super", "Harassment from building owner"];
export const needsReview = (title: string) => REVIEW_FIRST.includes(title);

export function isReadyMadeTitle(category: CategoryName, title: string): boolean {
  return TITLE_SUGGESTIONS[category].includes(title);
}
