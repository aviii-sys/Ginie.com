import { Link } from "react-router-dom";
import LegalPage, { type LegalSection } from "@/components/ginie/LegalPage";
import { SITE } from "@/lib/site";

const List = ({ items }: { items: React.ReactNode[] }) => (
  <ul className="list-disc space-y-1.5 pl-5 marker:text-dusty">
    {items.map((item, i) => (
      <li key={i}>{item}</li>
    ))}
  </ul>
);

const sections: LegalSection[] = [
  {
    id: "what-we-collect",
    title: "What we collect",
    body: (
      <List
        items={[
          <><strong>Account:</strong> your email address and password. Passwords are handled by our authentication provider and stored only as a secure hash. We use your email to sign you in and, unless you switch them off, to tell you about offers, messages and job updates you haven't seen in the app.</>,
          <><strong>Profile:</strong> the name, photo, bio, skills, categories and neighbourhood you choose to add.</>,
          <><strong>Approximate location:</strong> only if you choose to share it, rounded to about 1 km before it is saved.</>,
          <><strong>Activity:</strong> jobs you post, offers you make, chat messages and photos, ratings and reviews, and your credit history.</>,
          <><strong>Identity verification (optional):</strong> the name on your Aadhaar card, the last four digits of the number, and photos of the front and back of the card.</>,
          <><strong>Error reports:</strong> if something breaks, the error message, the page path (without any search terms), the app version and your browser type.</>,
        ]}
      />
    ),
  },
  {
    id: "what-is-public",
    title: "What other people can see",
    body: (
      <>
        <p>Anyone, including visitors without an account, can see:</p>
        <List
          items={[
            "jobs that are open, in progress or completed (title, description, category, reward, the area you typed, an approximate map area, photos, and the poster's name and photo);",
            "the public profile of members who list skills or are available to help (name, photo, bio, skills, neighbourhood, rating, reviews, number of completed jobs, and whether they are verified);",
            "an approximate area (about 1 km) for helpers only while they have switched on \"available\".",
          ]}
        />
        <p>Nobody else can see your email, credit balance, exact location, chat messages, verification documents or account status.</p>
      </>
    ),
  },
  {
    id: "who-sees-private",
    title: "Who can see private information",
    body: (
      <List
        items={[
          "Chat messages and photos: only the person who posted the job and the helper they chose.",
          "Identity documents: only you, and Ginie admins reviewing them. Admins open each image through a link that expires after 5 minutes.",
          "Reports you make: you and Ginie admins. The member you report is not told who reported them.",
          "Admins can see account details, credit history and escrow so they can resolve problems. Every admin action is recorded.",
        ]}
      />
    ),
  },
  {
    id: "services",
    title: "Services we rely on",
    body: (
      <>
        <p>Your browser connects to a few other services to run Ginie:</p>
        <List
          items={[
            <><strong>Supabase:</strong> hosts our database, sign-in and file storage.</>,
            <><strong>Vercel:</strong> hosts the website.</>,
            <><strong>Resend:</strong> delivers our emails. It receives your email address, your first name and the text of the message.</>,
            <><strong>Render:</strong> runs the small service that prepares notification emails. It reads only what a single email needs.</>,
            <><strong>OpenStreetMap:</strong> serves map images when you open a map. It can see your IP address, not your account.</>,
            <><strong>Google Fonts:</strong> serves the typefaces. It can see your IP address.</>,
            <><strong>Unsplash:</strong> serves the photos on the category pages.</>,
          ]}
        />
        <p>We do not sell your information, and we do not use advertising or tracking cookies.</p>
      </>
    ),
  },
  {
    id: "retention",
    title: "How long we keep things",
    body: (
      <List
        items={[
          "Your account and content: until you delete your account.",
          "Error reports: 30 days.",
          "Notifications you've read, and the record of any email about them: 90 days.",
          "After you delete your account, jobs you completed with other members stay in their history under the name \"Former member\", and your credit history is kept so everyone else's balances stay correct. Everything that identifies you is removed.",
        ]}
      />
    ),
  },
  {
    id: "choices",
    title: "Your choices",
    body: (
      <List
        items={[
          <>Edit or remove profile details at any time on your <Link to="/profile" className="text-plum underline decoration-lilac underline-offset-4 hover:decoration-plum">profile</Link>.</>,
          "Switch off \"available to help\" to disappear from the map, or remove your saved area entirely.",
          "Switch notification emails off on your profile, or with the unsubscribe link in any email. Sign-in and password emails are always sent.",
          <>Delete your account from your profile page. Open requests are cancelled and their credits returned; your profile, photos, documents and messages are removed. If something goes wrong, write to {SITE.contactEmail}.</>,
          <>Ask what we hold about you, or ask us to correct it, by writing to {SITE.contactEmail}.</>,
        ]}
      />
    ),
  },
  {
    id: "security",
    title: "How we protect it",
    body: (
      <p>
        Access to every piece of data is enforced by the database itself, not just by the app. Credits move only through
        checked, all-or-nothing operations. Identity documents are stored in a private space. If we ever learn of a breach
        affecting your information, we'll tell you.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: <p>If we change what we collect or who can see it, we'll update this page and the date at the top, and tell members in the app before the change takes effect.</p>,
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy"
      intro={
        <p>
          Ginie helps neighbours exchange time and skills. This page explains, in plain language, what we store, who can see
          it, and the choices you have.
        </p>
      }
      sections={sections}
    />
  );
}
