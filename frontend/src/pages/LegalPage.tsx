import { Brand } from "../components/ui/Brand";
import "./LegalPage.css";

export type LegalDocument = "terms" | "privacy";

export function legalDocumentFromHash(hash: string): LegalDocument | null {
  if (hash === "#terms") return "terms";
  if (hash === "#privacy") return "privacy";
  return null;
}

const terms = [
  ["About GOtru", "GOtru is a weather-aware truck route planning and decision-support application. It is not an emergency service, a certified navigation system, or a substitute for professional driver judgment."],
  ["Safe and lawful use", "Do not interact with GOtru while driving. Follow applicable traffic laws, vehicle and cargo restrictions, official road closures, employer safety procedures and directions from competent authorities. Verify the suitability of any route before departure."],
  ["Forecasts and recommendations", "Routing and forecasts depend on third-party services and sampled locations. Estimates may be incomplete, delayed or inaccurate. A low-risk forecast is not a guarantee of safe travel. An estimated arrival time does not establish actual arrival."],
  ["Accounts and journeys (planned)", "When accounts are enabled, protect your credentials and provide accurate information. You will be able to confirm, start, cancel and complete your own trips. A cancelled or completed journey will remain in your history until deleted under the applicable retention rules. Do not access another person's account without authorization."],
  ["Acceptable use", "Do not interfere with the service, bypass access controls or request limits, submit malicious data, impersonate others, or use the service to track people without authority."],
  ["Third-party services and availability", "Map, routing, weather, hosting and identity services may have separate terms and service limits. Connectivity and service availability are not guaranteed. Use alternative navigation and official safety information if GOtru is unavailable."],
  ["Sharing", "Share journey links only with intended recipients. Anyone holding an active read-only link may view the disclosed plan until the link expires or is revoked. Revocation cannot remove copies already made by recipients."],
  ["Changes and liability", "Features and these terms may change. Material changes should be communicated before they apply. Nothing in these draft terms is intended to exclude rights or remedies that cannot lawfully be excluded."],
];

const privacy = [
  ["Scope and operator", "This notice describes the existing journey planner and the proposed account-based journey service. The legal operator, business address and dedicated privacy contact must be confirmed before account registration is released."],
  ["Information used today", "GOtru processes selected origin and destination, departure time, cargo weight, checkpoint interval, route coordinates, forecasts and optional journey notes. The browser stores a random journey ownership credential and an introductory-screen preference. The server stores saved journey inputs, hashed ownership and sharing credentials, and sharing expiry times. Hosting infrastructure may process IP addresses and request logs."],
  ["Account information (planned)", "Registration is intended to use name, email, password credentials or verified external identity identifiers. Optional phone verification may use a phone number and one-time code. Trip state and timestamps will be associated with the account. Passwords must be hashed, not stored as readable text. Account and provider credentials must not appear in logs."],
  ["Location and trip tracking (planned)", "The current planner does not continuously collect device GPS location. A future live tracking feature would require a separate, informed location permission and a clear start/stop control. No background tracking is enabled by this draft. Its precise collection, retention, recipients and permissions must be documented before release."],
  ["Why information is processed", "Journey inputs are used to calculate routes, retrieve forecasts, assess risk and save requested plans. Browser credentials protect access to saved plans. Operational information supports security, reliability and abuse prevention. Account and tracking purposes and their applicable legal bases must be finalized before those features launch."],
  ["Service providers and recipients", "GOtru currently uses Vercel and Render for hosting, Neon PostgreSQL for production persistence, TomTom for geocoding and routing, Open-Meteo for weather and OpenFreeMap for map data. Necessary inputs or request metadata may be processed by these providers. Google, Meta and a WhatsApp verification provider may be added only after their integrations and data flows are reviewed. Infrastructure may process data outside the user's country; applicable safeguards must be documented."],
  ["Retention and sharing", "Saved plans are retained until deleted through Journey Vault under the current implementation. Read-only share links expire after seven days unless revoked earlier. Recipients may retain copies. Account, tracking, backup and operational-log retention periods still need to be finalized."],
  ["Security and your choices", "GOtru uses HTTPS and restricted access controls, but no system is perfectly secure. Current browser-based journey access depends on its local credential. Clearing browser storage may remove access to saved records. Where applicable, users may request access, correction, deletion, portability, restriction or object to processing, withdraw consent and complain to a relevant data protection authority. A verified contact and request workflow must be provided before account launch."],
  ["Updates", "This development draft will be replaced by an approved, dated and versioned notice before account registration or location tracking is released."],
];

export function LegalPage({ document }: { document: LegalDocument }) {
  const isPrivacy = document === "privacy";
  return (
    <main className="legal-page">
      <article className="legal-card">
        <header className="legal-heading">
          <Brand />
          <a href="#" className="legal-back">Back to GOtru</a>
        </header>
        <nav className="legal-nav" aria-label="Legal documents">
          <a href="#terms" aria-current={!isPrivacy ? "page" : undefined}>Terms of Service</a>
          <a href="#privacy" aria-current={isPrivacy ? "page" : undefined}>Privacy Policy</a>
        </nav>
        <h1>{isPrivacy ? "Privacy Policy" : "Terms of Service"}</h1>
        <p className="legal-draft" role="note">Development draft — version 0.1. Not effective. Operator details, retention and legal review pending.</p>
        {(isPrivacy ? privacy : terms).map(([heading, body], index) => (
          <section key={heading} className="legal-section">
            <h2>{index + 1}. {heading}</h2>
            <p>{body}</p>
          </section>
        ))}
        <a href="#" className="legal-back">Return to GOtru</a>
      </article>
    </main>
  );
}
