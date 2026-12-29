# Contributing to Draftloom

Thank you for helping improve Draftloom.

## Local Setup
1. Install Node.js 22+ and npm.
2. Run `npm install`.
3. Verify changes with:
   - `npm run typecheck`
   - `npm test`
   - `npm run build`
4. If editing `src-tauri/`, also run `cargo test --manifest-path src-tauri/Cargo.toml` on a machine with Rust installed.

## Architecture Rules
- Keep `src/core/` free of React and Tauri imports so model, DSL, layout, import/export, and SVG rendering stay pure and testable.
- Route all persistence, Git, keychain, and cloud AI calls through the `Backend` interface in `src/backend/types.ts`.
- Every drag interaction needs a keyboard/button alternative.
- Never commit API keys, secrets, or telemetry.
