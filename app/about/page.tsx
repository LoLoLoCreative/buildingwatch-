import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL } from "@/lib/contact";

export const metadata: Metadata = {
  title: "About and privacy | BuildingPulse",
  description: "Where BuildingPulse gets its data, how neighbor reports work, and what we collect",
};

// Every statement here describes what the code does. Change the two together.
export default function About() {
  const email = <a href={`mailto:${CONTACT_EMAIL}?subject=BuildingPulse`}>{CONTACT_EMAIL}</a>;
  return (
    <>
      <header className="site-header"><Link href="/">BuildingPulse</Link></header>
      <main className="about">
        <h1>About and privacy</h1>
        <p className="muted">Last updated December 31, 2026</p>

        <h2 id="about">What this is</h2>
        <p>BuildingPulse is a free, independent site by LoLoLoCreative. It puts New York City’s public housing records for a building in one place. It is not a City of New York site, and the city has not reviewed or approved it.</p>

        <h2 id="data">Where the records come from</h2>
        <p>Violations, 311 complaints, building outlines and addresses come from <a href="https://opendata.cityofnewyork.us/">NYC Open Data</a> and the city’s address search. We sort records into categories automatically, and some land in the wrong one.</p>
        <p>Records can be late, incomplete or filed under another address. A building with many apartments will usually have more of them, and a building with none on record can still have problems. Check anything important with <a href="https://hpdonline.nyc.gov/hpdonline/">HPD Online</a> before you act on it.</p>
        <p>Only the city can correct a city record. If we are showing one wrongly, tell us at {email}.</p>

        <h2 id="reports">Neighbor reports</h2>
        <p>Anyone can report an issue here without an account. These reports are the words of the people who sent them. We do not check whether they are true, and they do not go to the city. For no heat, no hot water or anything urgent, <a href="tel:311">call 311</a>. In an emergency, <a href="tel:911">call 911</a>.</p>
        <p>When you send a report, you agree that:</p>
        <ul>
          <li>it is true as far as you know, and about something you saw or lived with yourself</li>
          <li>it does not name or identify a person, and has no apartment, phone or email details</li>
          <li>it has no threats, insults, discrimination or advertising</li>
          <li>we may show it on BuildingPulse, shorten it, or take it down</li>
        </ul>
        <p>Most reports show right away with their category, and with their title if it came from our list. Text you write yourself stays hidden until we have looked at it. So does the whole report if its title is about a person, or if a building gets more than three reports in a day.</p>
        <p>To keep one person from flooding a building, each internet connection can send five reports a day, and one per building for the same kind of problem every 30 days.</p>

        <h2 id="removal">Ask us to remove a report</h2>
        <p>Tenants, owners and managers can all ask. Email {email} with the building’s address, which report it is, and what is wrong with it. We will look at it and write back. We remove reports that break the rules above.</p>
        <p>If you sent a report and want it deleted, email us the address, the date and what it said.</p>

        <h2 id="privacy">Privacy</h2>
        <p>There are no accounts, no ads and no tracking cookies. We do not sell your information.</p>
        <ul>
          <li><b>Address searches.</b> We look up the address you enter with the city’s data services. The request comes from our server, so the city does not see who asked. We do not keep a list of who searched for what.</li>
          <li><b>Neighbor reports.</b> We keep the building, category, title, description and time. To stop repeat reports we also keep a scrambled code made from your IP address, not the address itself. We erase the code after 30 days and never show it.</li>
          <li><b>Visitor counts.</b> PostHog tells us which features are used, such as a search in Brooklyn. It receives your IP address, browser and device type, and the site you came from. We do not send it the address you searched for, and we do not record your screen. If your browser sends a Do Not Track signal, we do not count your visit.</li>
          <li><b>Running the site.</b> Vercel hosts the site and Supabase stores the reports. Vercel’s logs can include your IP address and the pages and addresses requested. Map tiles load straight from OpenFreeMap, which can see your IP address and the area of the map you are looking at.</li>
          <li><b>Email.</b> If you write to us, we use your message to answer you.</li>
        </ul>
        <p>Those companies handle this information to provide their services to us. We share it with no one else unless the law requires it.</p>
        <p>You can ask what we hold about you, or ask us to correct or delete it, at {email}. Because there are no accounts, we may need details from you to find a report. BuildingPulse is not meant for children under 13, and we do not knowingly collect information from them.</p>
        <p>If we change how we handle information, we will update this page and its date.</p>

        <h2 id="terms">Using BuildingPulse</h2>
        <p>BuildingPulse is provided as it is, without any warranty. It is general information, not legal, financial or real estate advice. As far as the law allows, LoLoLoCreative is not responsible for losses that come from relying on it. Do not use it to harass anyone, break the law or overload the site.</p>
      </main>
    </>
  );
}
