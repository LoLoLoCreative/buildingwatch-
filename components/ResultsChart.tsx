import { CATEGORY_NAMES, CategoryName } from "@/lib/categories";

export default function ResultsChart({ counts }: { counts: Record<CategoryName, number> }) {
  const data = CATEGORY_NAMES
    .map((name) => ({ name, count: counts[name] ?? 0 }))
    .sort((a, b) => b.count - a.count);
  const max = Math.max(data[0].count, 1);

  return (
    <dl className="chart">
      {data.map(({ name, count }) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>
            <span className="track"><span style={{ width: `${(count / max) * 100}%` }} /></span>
            <b>{count.toLocaleString("en-US")}</b>
          </dd>
        </div>
      ))}
    </dl>
  );
}
