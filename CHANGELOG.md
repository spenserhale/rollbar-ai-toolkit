# Changelog

## 0.4.0 — 2026-12-01

### Changed

- Development tooling moves to Vite Plus 1.8 and Vitest 5.1. Vite Plus supports Node ^22.18, ^24.11 or >=26.
- Tests import from `vite-plus/test`, so the Vitest version always matches the one Vite Plus uses.
- Pull requests now run checks, type checks and tests in CI.

### Security

- Standalone binaries no longer load `bunfig.toml` from the directory they run in. A `preload` entry there could run code.
- Standalone binaries no longer let Bun load `.env`, `.env.local` or similar files into the process environment. Only the SDK reads `.env`, so values keep their `.env` source. Settings that were only in `.env.local` are no longer read.
- A project `.env`, or a config file it selects, can no longer send credentials it did not supply itself (from the keychain, process environment, `--token`, another file, user config or profiles) to a non-default `ROLLBAR_BASE_URL`. Such a configuration now fails with a configuration error.
- Vite Plus 1.8 and Vitest 5.1 resolve the open Dependabot alerts for those two packages.

## 0.3.0 — 2026-11-09

### Added

- OS credential storage through Bun.secrets with shared CLI, SDK and MCP configuration resolution.
- `auth set`, `auth list`, `auth delete` and `auth migrate`, including hidden prompts, explicit stdin input, dry runs and redacted credential provenance.
- Redacted `config show` diagnostics with keychain availability status.
- Configuration and security guides covering migration and MCP setup without plaintext credentials.

### Changed

- Credential precedence is process environment, nearest `.env`, keychain, saved user configuration, then defaults; explicit per-call overrides retain priority.
- MCP reloads credentials on every tool call, so key rotation applies without restarting the host.
