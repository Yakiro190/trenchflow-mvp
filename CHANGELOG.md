# CHANGELOG

## 0.2.0 - 2026-04-29

### Added

- Full lint/format/test tooling with CI workflow
- Shared analysis pipeline in `packages/shared/src/analysis.ts`
- New data adapter package (`packages/data`) with demo + DexScreener + placeholders
- Stronger transaction decode + safety checks in `packages/solana`
- Extension hardening:
  - optional host permissions
  - options page
  - scan once mode
  - pause/auto-scan toggles
  - audit log
  - tabbed side panel
- API repository layer with database fallback patterns
- Security center decode UX upgrade
- Unit tests + minimal e2e coverage
- Security/privacy/roadmap docs

### Changed

- Landing page copy and visual hierarchy upgraded
- Terminal UX expanded with source/confidence context and execution lock states
- Watchlist and paper mode feature depth increased
- Environment variable model expanded

### Fixed

- Removed duplicated scoring logic between web fallback and API
- Removed "lint skipped" scripts
- Build/typecheck/lint pipeline hardened
