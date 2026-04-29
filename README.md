# TrenchFlow MVP

**One-liner:** The signal-to-execution layer for Solana trench traders.  
**Core promise:** See the signal. Decode the trap. Execute before the crowd.

TrenchFlow is built as a full monorepo MVP with:
- premium landing page
- web terminal dashboard (`/app`)
- Fastify API
- deterministic scoring engine
- Solana safety utilities
- Chrome extension (Manifest V3) with on-page CA detection + side panel analysis

> This MVP is intentionally safety-first:
> - no seed phrase collection
> - no private key storage
> - no hidden transaction instructions
> - no auto-trading
> - demo data is clearly labeled when live integrations are missing

---

## Monorepo Architecture

```txt
apps/
  web/          # Next.js landing + terminal dashboard
  api/          # Fastify API + Prisma schema
  extension/    # Chrome extension MV3 side panel + content script
packages/
  ui/           # Shared premium UI primitives
  shared/       # Constants, fixtures, deterministic demo builders
  solana/       # Address validation, decode helpers, safety checks, adapters
  scoring/      # HumanFlow / DevRisk / Impulse deterministic scoring
  types/        # Shared TypeScript contracts
```

---

## Product Surface

### Landing (`/`)
Includes all requested sections:
1. Hero + animated terminal-style preview
2. Problem section (old workflow vs TrenchFlow flow)
3. Product modules grid
4. Security manifesto
5. Functional live demo terminal preview
6. Extension preview + permission rationale
7. Generic comparison table (no competitor names)
8. Final CTA block

### Web App (`/app`)
Tabs implemented:
- Terminal
- Watchlist (localStorage persistence)
- Wallet Radar
- DevTrace
- Paper Mode (localStorage persistence)
- Security Center
- Settings

Includes:
- demo mode badge
- wallet connected/disconnected status
- loading skeletons, empty states, error states
- keyboard shortcuts:
  - `Cmd/Ctrl + K` → CA search modal
  - `Esc` → closes command palette

### API (`apps/api`)
Routes implemented:
- `GET /api/analyze-token?address=`
- `GET /api/wallet/:address`
- `GET /api/devtrace/:wallet`
- `POST /api/watchlist`
- `POST /api/paper-trade`
- `POST /api/decode-transaction`

If live integrations are missing, API returns realistic **`demo: true`** payloads.

### Extension (`apps/extension`)
Manifest V3 extension with:
- minimal permissions for required behavior
- content script CA detection on visible page text
- subtle TrenchFlow underline highlight on detected addresses
- side panel with:
  - Analyze
  - Open in TrenchFlow Terminal
  - Copy CA
  - Add to Watchlist
- explicit safety and permission rationale

No seed/private key capture, no auto-execution logic.

---

## Security Model

- **No private key handling** in codebase
- **No seed phrase prompts**
- **No hidden instruction execution**
- **Transaction decode + safety checks** before signing flows
- **Fee visibility** in decoder output
- **Simulation placeholder** included with explicit demo warning
- **Input validation** with Zod + Solana address checks
- **Rate limiting** configured in Fastify (`@fastify/rate-limit`)
- **No `eval` / no remote script execution**
- Extension uses textContent rendering (no unsafe HTML injection)

---

## Setup

## 1) Prerequisites
- Node.js 20+
- Corepack enabled (recommended) or pnpm installed
- PostgreSQL (for future persistence)
- Redis (optional, for future live feed architecture)

## 2) Install
```bash
corepack pnpm install
```

## 3) Environment
```bash
cp .env.example .env
```

## 4) Run web app
```bash
corepack pnpm dev
```
Web runs at `http://localhost:3000`.

## 5) Run API (optional but recommended)
```bash
corepack pnpm --filter @trenchflow/api dev
```
API runs at `http://localhost:4001`.

## 6) Build extension
```bash
corepack pnpm --filter @trenchflow/extension build
```
Output: `apps/extension/dist`

## 7) Load extension in Chrome
1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select `apps/extension/dist`

---

## Prisma Schema

Schema file: `apps/api/prisma/schema.prisma`  
Models included:
- `User`
- `WatchlistItem`
- `TrackedWallet`
- `TokenSnapshot`
- `TokenRiskReport`
- `PaperTrade`
- `DecodedTransaction`
- `SignalEvent`

---

## Demo Mode vs Production-Ready

### Demo Mode (implemented now)
- deterministic scoring fixtures
- fallback token analysis / dev trace / wallet radar
- simulated transaction placeholder
- extension side panel demo analysis if API unavailable

### Production-Ready Foundations (implemented)
- adapter interfaces for Jupiter / Raydium / Pump.fun
- API route contracts
- safety check pipeline and decode report structure
- Prisma schema + data model
- rate-limit + input validation scaffolding

---

## TODO: Production Integrations

1. **Market Data Adapters**
   - connect Birdeye / DexScreener / on-chain indexers
   - add cache layer (Redis)

2. **Execution Adapters**
   - wire real Jupiter quote/build/swap transaction flow
   - add Raydium + Pump.fun swap adapters

3. **Wallet Cluster Intelligence**
   - graph-backed clustering service
   - funding path analysis with confidence scoring

4. **Transaction Decoder**
   - full route decoding from serialized transactions
   - richer unknown-program classification

5. **Auth + User Data**
   - add wallet-linked auth session model
   - persist watchlist, tracked wallets, paper trades in Postgres

6. **WebSocket Feeds**
   - live contract-detection events
   - streaming token risk updates

7. **Extension Hardening**
   - add stricter host-match controls
   - optional user-selected site-scoping

8. **Security Auditing**
   - static + dynamic extension audit
   - fuzz testing for decoder safety checks

---

## Main File Map

- Landing page: `apps/web/components/landing-page.tsx`
- Dashboard: `apps/web/components/dashboard.tsx`
- API server: `apps/api/src/server.ts`
- API scoring pipeline: `apps/api/src/lib/analyze.ts`
- Solana safety utilities: `packages/solana/src/index.ts`
- Scoring engine: `packages/scoring/src/index.ts`
- Demo fixtures: `packages/shared/src/index.ts`
- Extension content scanner: `apps/extension/src/content.ts`
- Extension side panel: `apps/extension/src/sidepanel.ts`
- Extension service worker: `apps/extension/src/background.ts`

---

## Notes

- This MVP is intentionally transparent about demo fixtures.
- It is designed to be a serious base for a security-first Solana trading product, not a black-box click-faster tool.
