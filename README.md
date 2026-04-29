# TrenchFlow Prototype

**Positioning:** Trade the signal only after you decode the trap.  
**One-liner:** The signal-to-execution layer for Solana trench traders.

TrenchFlow is a monorepo prototype for Solana traders who care about speed **and** signing safety.
It combines:

- contract address detection (web + extension)
- token risk scoring (HumanFlow / DevRisk / Impulse)
- wallet/dev behavior context
- transaction decode + safety checks before execution

---

## Product safety principles

- No seed phrase collection
- No private key storage
- No hidden transaction instructions
- No hidden fees
- No auto-trading without explicit user confirmation
- Demo data is always labeled as demo
- Adapter failures degrade safely to demo/fallback mode

---

## Monorepo architecture

```txt
apps/
  web/          Next.js app (landing + /app trading terminal)
  api/          Fastify API (validation, adapters, decode endpoints)
  extension/    Chrome MV3 extension (side panel + options + scoped scanner)

packages/
  types/        shared contracts
  scoring/      deterministic scoring functions
  solana/       address validation, decoder, safety checks, swap quote adapters
  shared/       shared analysis pipeline + fixtures + constants
  data/         market data adapter layer (demo, dexscreener, placeholders)
  ui/           shared UI primitives
```

---

## Core flows implemented

### Web terminal (`/app`)

- Terminal tab with:
  - CA input + analysis
  - source/confidence badges
  - HumanFlow / DevRisk / Impulse explanation panels
  - caution summary + execution lock states
  - route provider selector, quote refresh, slippage/priority presets
  - decoder preview and simulation-only execution framing
- Watchlist with notes/tags/filter/sort/remove
- Wallet Radar with quality score + dev-link context
- DevTrace with timeline + repeat metadata
- Paper Mode with buy/sell PnL and manual close
- Security Center with paste/decode/copy report flow

### API

- `GET /api/analyze-token?address=`
- `GET /api/wallet/:address`
- `GET /api/devtrace/:wallet`
- `GET /api/watchlist`
- `POST /api/watchlist`
- `POST /api/paper-trade`
- `POST /api/decode-transaction`
- `GET /api/simulate/:address`
- `GET /health`
- `GET /api/docs` (OpenAPI-lite JSON)

### Extension (MV3)

- No all-sites scanning by default
- Optional host permissions (site-by-site)
- Side panel tabs:
  - Detections
  - Analysis
  - Security
  - Permissions
  - Audit log
- Options page:
  - API URL + App URL settings
  - allow/revoke supported domains
  - custom domain grants
  - pause scanner / auto-scan toggles
- Local audit log stores only:
  - domain
  - detection count
  - timestamp

---

## Shared analysis pipeline (single source of truth)

Located in `packages/shared/src/analysis.ts`:

- `buildTokenAnalysis()`
- `buildDemoTokenAnalysis()`
- `buildLiveTokenAnalysisPlaceholder()`
- `deriveRiskExplanations()`
- `buildCautionSummary()`

Both API and web fallback use this pipeline to avoid duplicated scoring logic.

---

## Adapter layer

`packages/data` defines `MarketDataProvider` with:

- `getTokenOverview`
- `getTokenLiquidity`
- `getTokenHolders`
- `getTokenTrades`
- `getTokenSocialSignals`
- `getTokenDataset`

Adapters:

- `DemoMarketDataAdapter`
- `DexScreenerMarketDataAdapter`
- `BirdeyeMarketDataAdapter` (placeholder)
- `SolanaRpcMarketDataAdapter` (placeholder)

Every dataset carries metadata:

- `source`
- `demo`
- `fetchedAt`
- `confidence`
- `stale`

---

## Transaction decoder scope

`packages/solana/src/index.ts` now supports:

- decoding serialized tx input (base64 / base58 / JSON)
- version labels (`legacy`, `v0`, `unknown`)
- instruction extraction and partial program classification
- signer/writable summaries
- transfer summaries (SOL + SPL placeholder)
- safety findings and sign verdict

Current labels in UI/API:

- `decoded`
- `partially_decoded`
- `unknown_program`
- `needs_manual_verification`

> This is **not** a full formal audit engine yet. Unknown and partial routes still require manual verification.

---

## Local setup

### 1) Prerequisites

- Node.js 20+
- Corepack enabled
- pnpm via Corepack

### 2) Install

```bash
corepack pnpm install
```

### 3) Configure env

```bash
cp .env.example .env
```

### 4) Run apps

Web:

```bash
corepack pnpm dev
```

API:

```bash
corepack pnpm --filter @trenchflow/api dev
```

All apps in parallel:

```bash
corepack pnpm dev:all
```

---

## Build verification

Run these before merge:

```bash
corepack pnpm install
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
corepack pnpm --filter @trenchflow/web build
corepack pnpm --filter @trenchflow/api build
corepack pnpm --filter @trenchflow/extension build
```

---

## Testing

Unit/integration:

```bash
corepack pnpm test
```

Covers:

- scoring stability
- caution logic
- analysis determinism
- address validation
- transaction safety findings
- API invalid input
- extension extraction utility behavior

E2E (Playwright):

```bash
corepack pnpm test:e2e
```

---

## Chrome extension loading

1. Build extension

```bash
corepack pnpm --filter @trenchflow/extension build
```

2. Open `chrome://extensions`
3. Enable Developer Mode
4. Load unpacked: `apps/extension/dist`

---

## Demo mode vs live mode

### Demo mode

Used when live adapters are unavailable or disabled.

- clearly marked in API and UI
- deterministic data
- safe simulation framing

### Live mode

Uses configured adapters and keeps fallback behavior safe.
If live fetch fails, TrenchFlow returns fallback data with source/confidence metadata.

---

## Deployment notes

- Web/API can be deployed separately (Vercel/Fly/Render style split)
- Extension build artifacts are static in `apps/extension/dist`
- CI workflow: `.github/workflows/ci.yml`

---

## Security + Privacy + Roadmap

See:

- `SECURITY.md`
- `PRIVACY.md`
- `ROADMAP.md`
- `CHANGELOG.md`

---

## Known limitations

- Birdeye and RPC adapters are placeholders
- No production execution pipeline wired to wallet signing yet
- Decoder includes partial program classification; unknown programs require manual review
- Auth/session is a placeholder design (no SIWS flow yet)
