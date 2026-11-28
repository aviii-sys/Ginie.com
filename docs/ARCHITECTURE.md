# GINIE (Genie Magic Hub) – Architecture

## High-level system architecture

```mermaid
flowchart TB
    subgraph Client["🖥️ Client"]
        Browser["Browser"]
        SPA["React SPA\n(Vite + TypeScript)"]
        Browser --> SPA
    end

    subgraph Frontend["Frontend stack"]
        React["React 18"]
        Router["React Router"]
        Query["TanStack Query"]
        UI["shadcn/ui\n(Tailwind + Radix)"]
        React --> Router
        React --> Query
        React --> UI
    end

    subgraph BaaS["Supabase (BaaS)"]
        Auth["Auth\n(Session, OAuth)"]
        DB["PostgreSQL\n(Database)"]
        Realtime["Realtime\n(Subscriptions)"]
        Storage["Storage\n(Files)"]
    end

    subgraph External["External"]
        R2["CDN / R2\n(Static assets, images)"]
    end

    SPA --> Frontend
    SPA -->|REST / Realtime| Auth
    SPA -->|CRUD, RPC| DB
    SPA -->|Subscriptions| Realtime
    SPA -->|Upload / URLs| Storage
    SPA -->|Images, OG| R2
```

---

## Layered architecture

```mermaid
flowchart LR
    subgraph Presentation["Presentation layer"]
        Pages["Pages\n(Index, Dashboard, Jobs, Chat, Admin…)"]
        Components["Components\n(UI, Layout, Forms)"]
        Hooks["Hooks & Context\n(Auth, Verification)"]
    end

    subgraph Application["Application layer"]
        Router["React Router"]
        State["React Query\n(Server state)"]
        Forms["React Hook Form\n+ Zod"]
    end

    subgraph Integration["Integration layer"]
        SupabaseClient["Supabase client"]
        API["Supabase API\n(Auth, DB, Realtime)"]
    end

    subgraph Services["External services"]
        Supabase["Supabase"]
        CDN["CDN / R2"]
    end

    Pages --> Components
    Pages --> Hooks
    Pages --> Router
    Components --> State
    Components --> Forms
    Hooks --> SupabaseClient
    State --> SupabaseClient
    SupabaseClient --> API
    API --> Supabase
    Components --> CDN
```

---

## Data flow (auth & jobs)

```mermaid
sequenceDiagram
    participant User
    participant React as React SPA
    participant AuthCtx as AuthContext
    participant Supabase as Supabase
    participant DB as PostgreSQL

    User->>React: Open app / Login
    React->>AuthCtx: Check session
    AuthCtx->>Supabase: getSession() / signIn()
    Supabase->>DB: Auth / User metadata
    DB-->>Supabase: User / Session
    Supabase-->>AuthCtx: Session
    AuthCtx-->>React: User state
    React->>User: Render (Index / Dashboard)

    User->>React: Post job / Browse / Chat
    React->>Supabase: CRUD (jobs, messages, profiles)
    Supabase->>DB: SQL / Realtime
    DB-->>Supabase: Data / Events
    Supabase-->>React: Data (via Query / Realtime)
    React->>User: Updated UI
```

---

## Frontend structure (simplified)

```mermaid
flowchart TB
    subgraph Entry["Entry"]
        index["index.html"]
        main["main.tsx"]
        App["App.tsx"]
        index --> main --> App
    end

    subgraph Providers["Providers"]
        QueryClient["QueryClientProvider"]
        Router["BrowserRouter"]
        Auth["AuthProvider"]
        Tooltip["TooltipProvider"]
    end

    subgraph Routes["Routes"]
        Public["/, /auth/callback, /reset-password"]
        Protected["/dashboard, /profile, /wallet, /services, /post-job, /jobs, /job/:id, /chat/:jobId, /rate/:jobId, /nearby"]
        Admin["/admin"]
    end

    subgraph Features["Feature areas"]
        AuthPages["Auth, ResetPassword, AuthCallback"]
        Dashboard["Dashboard, Profile, Wallet"]
        Jobs["ServiceCategory, Subcategory, PostJob, BrowseJobs, JobDetail"]
        Chat["ChatPage"]
        Rate["RatePage"]
        Nearby["NearbyHelpers (Leaflet)"]
        Admin["AdminPage (overview, users, jobs, verifications, credits, logs)"]
    end

    App --> QueryClient
    App --> Router
    App --> Auth
    App --> Routes
    Routes --> Public
    Routes --> Protected
    Routes --> Admin
    Protected --> Dashboard
    Protected --> Jobs
    Protected --> Chat
    Protected --> Rate
    Protected --> Nearby
```

---

## Technology summary

| Layer        | Technology |
|-------------|------------|
| **Client**  | Browser, React 18, TypeScript, Vite |
| **UI**      | Tailwind CSS, shadcn/ui (Radix), Framer Motion, Lucide |
| **State**   | TanStack Query, React Hook Form, AuthContext |
| **Backend** | Supabase (Auth, PostgreSQL, Realtime, Storage) |
| **Assets**  | CDN / R2 (images, OG) |
| **Dev**     | ESLint, Vitest, GitHub Actions; hosted on Vercel |

To view Mermaid diagrams: use VS Code (with a Mermaid extension), GitHub, or [mermaid.live](https://mermaid.live).
