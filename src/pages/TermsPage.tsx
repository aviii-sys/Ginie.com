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
    id: "what-ginie-is",
    title: "What Ginie is",
    body: (
      <p>
        Ginie connects neighbours who need a hand with neighbours who can give one. Helpers are members of the community,
        not Ginie staff or contractors. Each exchange is an agreement between the two members involved.
      </p>
    ),
  },
  {
    id: "accounts",
    title: "Your account",
    body: (
      <List
        items={[
          "You must be at least 18 to create an account.",
          "Use your real name, and keep one account per person.",
          "Keep your password private. You're responsible for what happens on your account.",
        ]}
      />
    ),
  },
  {
    id: "credits",
    title: "Credits",
    body: (
      <List
        items={[
          "Credits are a way to say thank you and keep help balanced. They are not money, have no cash value, and can't be bought, sold, transferred outside Ginie or cashed out.",
          "Never ask for or accept cash or other payment for a job arranged on Ginie.",
          "We may change how credits are earned (for example welcome or daily credits), correct mistakes in balances, and remove credits gained through abuse.",
        ]}
      />
    ),
  },
  {
    id: "escrow",
    title: "How a job works",
    body: (
      <List
        items={[
          "When you post a job, the credits you offer are held in escrow and can't be spent.",
          "You can cancel and get every credit back until you choose a helper.",
          "After you choose a helper, the credits stay in escrow until you confirm the job is done; then they move to the helper. Confirmation can't be undone.",
          "If something goes wrong after a helper is chosen, contact us. Admins can refund or release escrow after looking at what happened.",
        ]}
      />
    ),
  },
  {
    id: "conduct",
    title: "Being a good neighbour",
    body: (
      <>
        <p>Please don't:</p>
        <List
          items={[
            "post anything illegal, dangerous, discriminatory, sexual or hateful;",
            "harass, threaten or mislead other members;",
            "use Ginie for professional services that legally require a licence you don't hold, or for medical or legal emergencies;",
            "spam, create fake accounts or try to get around Ginie's limits and safeguards;",
            "share someone else's personal information without their permission.",
          ]}
        />
        <p>
          Use the Report option on any job, member or message that worries you. We review every report and may remove
          content or suspend accounts.
        </p>
      </>
    ),
  },
  {
    id: "safety",
    title: "Safety",
    body: (
      <List
        items={[
          "Meet in a public place when you can, and tell someone where you're going.",
          "Share your exact address only in the private chat, after you've chosen someone.",
          "Never share passwords, one-time codes or payment details.",
          "A verified badge means we've checked an identity document, not that we vouch for the person. Use ratings and your own judgement.",
          <>In an emergency, call {SITE.emergencyNumber}.</>,
        ]}
      />
    ),
  },
  {
    id: "responsibility",
    title: "Our responsibility",
    body: (
      <p>
        We work hard to keep Ginie safe and available, but we can't guarantee that every member, job or exchange will go
        as expected. To the extent the law allows, Ginie isn't responsible for what members do, or for loss or damage
        arising from an exchange between members.
      </p>
    ),
  },
  {
    id: "ending",
    title: "Suspension and leaving",
    body: (
      <List
        items={[
          <>We may suspend accounts that break these terms. To appeal, write to {SITE.contactEmail}.</>,
          <>You can delete your account at any time from your <Link to="/profile" className="text-plum underline decoration-lilac underline-offset-4 hover:decoration-plum">profile</Link>. See the <Link to="/privacy" className="text-plum underline decoration-lilac underline-offset-4 hover:decoration-plum">Privacy</Link> page for what happens to your data.</>,
        ]}
      />
    ),
  },
  {
    id: "changes",
    title: "Changes",
    body: <p>We'll update these terms when Ginie changes and tell members in the app before significant changes take effect.</p>,
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of use"
      intro={<p>These terms explain how Ginie works and what we expect from everyone who uses it. They're short on purpose.</p>}
      sections={sections}
    />
  );
}
