import { CONTACT_EMAIL } from "@/lib/contact";

export default function Footer() {
  return (
    <footer className="site-footer muted">
      <div>
        <p>Data from NYC Open Data. BuildingPulse is not affiliated with the City of New York, and records can be late or wrong.</p>
        <p>© 2026 LoLoLoCreative</p>
      </div>
      <nav aria-label="Footer">
        <a className="link" href="/about">About and privacy</a>
        <a className="link" href={`mailto:${CONTACT_EMAIL}?subject=BuildingPulse`}>Contact</a>
      </nav>
    </footer>
  );
}
