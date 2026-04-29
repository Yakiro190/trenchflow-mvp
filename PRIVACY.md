# PRIVACY

## Data principles

TrenchFlow is designed to minimize sensitive data collection.

## What the prototype stores

### Web app (local mode)

- watchlist items
- paper trades
- tracked wallets

Stored in browser localStorage.

### Extension

- local settings (scanner toggles, URLs)
- detection cache per tab (session storage)
- local audit log entries:
  - domain
  - number of detections
  - timestamp

## What the prototype does NOT store

- seed phrases
- private keys
- passwords
- page body content snapshots

## API data

When database is configured, API can persist:

- watchlist records
- paper trades
- token risk snapshots
- decoded transaction reports

No wallet secret material is stored.

## Third-party sources

When enabled, market data may be fetched from external providers (DexScreener/Birdeye/RPC).
Provider terms and privacy policies apply.
