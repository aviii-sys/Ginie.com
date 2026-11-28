# Ginie – Your Neighborhood Help Exchange

Ginie is a community-driven platform that connects people who need help with nearby helpers — all powered by a credit-based economy instead of cash.

## What is Ginie?

Ginie makes it easy to get things done by matching **help seekers** with **local helpers**. Whether you need a delivery picked up, a repair done, tutoring, or any everyday task — Ginie connects you with verified people nearby who can help.

## How It Works

1. **Post a Job** – Describe what you need, set a credit reward, and publish.
2. **Get Bids** – Nearby helpers see your job and send offers.
3. **Choose a Helper** – Pick the best fit based on ratings, reviews, and distance.
4. **Get It Done** – Chat in real-time, track progress, and confirm completion.
5. **Rate & Pay** – Credits transfer automatically upon job completion.

## Key Features

- 👀 **Open to explore** – Browse jobs, helpers and ratings without an account; sign in only to take part
- 🗺️ **Interactive Map** – Find jobs and helpers nearby; locations are only ever shown to about 1 km
- 💬 **In-App Chat** – Communicate directly with helpers, share images and delivery proofs
- ⭐ **Ratings & Reviews** – Build trust through community feedback
- 🪙 **Credit System** – Earn credits by helping others, spend them when you need help
- ✅ **Identity Verification** – Aadhaar-based verification for safety and trust
- 🔒 **Escrow Protection** – Credits are held safely until work is confirmed complete
- 📂 **Service Categories** – Browse organized categories like delivery, repairs, tutoring, and more

## Tech Stack

- **Frontend**: React, TypeScript, Vite, Tailwind CSS, shadcn/ui
- **Backend**: Supabase (Postgres with row-level security, Auth, Realtime, Storage, Edge Functions)
- **Hosting**: Vercel (website)
- **Email**: Resend: sign-up and password emails through Supabase Auth SMTP; notification emails from the `ginie-notifier` service on Render (`services/notifier`, `render.yaml`)
- **Maps**: Leaflet + OpenStreetMap
- **Animations**: Framer Motion

## Getting Started

```sh
# Clone the repository
git clone <YOUR_GIT_URL>

# Navigate to the project
cd ginie

# Install dependencies
npm install

# Start the dev server
npm run dev
```

## Scripts

```sh
npm run dev        # start the dev server
npm run build      # production build
npm run typecheck  # TypeScript
npm run lint       # ESLint
npm test           # UI tests (guest access, sign-in prompts, redirect safety)
npm run test:db    # database security tests against a throwaway local Postgres (needs PostgreSQL 15+)
```

## Security

Credits, roles, verification and job state can only change through database
functions that check who is calling; guests read through two public views.
See [docs/SECURITY.md](docs/SECURITY.md) for the model, the deployment runbook
(including one-off clean-up steps) and known limits.

## Design

[docs/DESIGN.md](docs/DESIGN.md) covers the palette, type, motion and the
photography rules. Library photos are illustrative and credited at `/credits`,
and they never appear on a job card. It also explains how to add a photo or
rename a category safely.

## Production readiness

[docs/PRODUCTION_READINESS.md](docs/PRODUCTION_READINESS.md) tracks what's done
and what still needs the project owner (hosting, Supabase settings, legal review)
before launch. Copy `.env.example` to `.env` to get started locally.

## License

This project is proprietary. All rights reserved.
