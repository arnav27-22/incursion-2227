# Contributing

INCURSION 2227 is a creator-led project by **Arnav Pagare**, currently prepared for the Astra 6.3 Game Builders Challenge. The repository is public so the work and progress can be inspected, but it is **not open source**: `package.json` declares `"license": "UNLICENSED"` and no licence is granted for original project code, art, story, name or branding.

## Before contributing

- Open an issue or contact the creator first to discuss significant changes, especially new dependencies, story/character designs, art or large refactors. Do not assume a pull request will be merged; unsolicited PRs may be closed.
- By submitting a contribution you confirm it is your original work (or properly licensed) and that you grant the creator permission to use, modify and distribute it as part of INCURSION 2227. Do not submit work you cannot license this way.
- Follow `AGENTS.md`; it applies to human contributors and AI agents alike.

## Ground rules

1. **Be honest.** No fake features, fake telemetry, placeholder buttons presented as real, fabricated test/performance output or unverified deployment claims.
2. **Stay in phase.** Phase 1 delivers the *FIRST CONTACT* mission on the Phase 0 foundation. Campaign, orbital, story-cinematic and other Phase 2+ additions require approved scope from `ROADMAP.md`.
3. **Keep it lightweight.** No heavy frameworks, background services, global packages or unvetted dependencies. Check `DEPENDENCY_PLAN.md` criteria.
4. **Keep Pages compatibility.** All runtime references in `docs/` must be relative; no CDN or root-absolute `/...` paths. Runtime libraries are vendored with licence notices.
5. **Respect licences and provenance.** No copyrighted game assets, music, fonts, logos, real OpenAI branding or unlicensed code. Record every asset in `CREDITS.md` / `THIRD_PARTY_LICENSES.md`.
6. **No secrets or personal data.** Never commit tokens, credentials, `.env` files or private information; do not add analytics or network calls without explicit approval.
7. **Be decent.** Discuss ideas and reviews respectfully. Harassment, discrimination or plagiarism are not welcome.

## Development workflow

```bash
npm ci
npm run dev       # http://127.0.0.1:5173
npm run check     # validator (342 checks) + 48 unit tests
npm run build     # optional Vite sanity build
```

Before opening a pull request:

- [ ] `npm run check` passes.
- [ ] `npm run build` passes.
- [ ] Renderer/UI/gameplay changes were smoke-tested per `DEVELOPMENT.md` (desktop flow, character viewer when affected, mobile touch width, `?renderer=2d`, WebGL disabled, console/overflow check).
- [ ] New logic has tests or a documented reason why not.
- [ ] `STATUS.md`, `CHANGELOG.md`, `TESTING.md` and affected docs reflect actual results.
- [ ] No `dist/`, `node_modules/`, secrets, temp files or unrelated reformatting in the diff.
- [ ] Visuals use the palette/typography in `GRAPHICS_PIPELINE.md` and respect reduced motion.

## Commit and PR style

- Use short imperative commit messages, optionally with a conventional prefix (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
- Keep commits focused and explain **what changed and how it was verified**.
- In the PR description include: motivation, summary of changes, test commands/results, browser/device details for rendering changes, screenshots for visual changes, and known limitations.
- Do not bump dependency pins, alter licences, add telemetry or change deployment workflows without the creator's prior approval.

## Reporting issues

Use the GitHub issue tracker: <https://github.com/arnav27-22/incursion-2227/issues>. Include steps to reproduce, expected vs actual behaviour, browser/OS/device details, whether WebGL2 or Canvas 2D was active, and console output if relevant. Do not include secrets or personal data in issue reports.

## AI-assisted contributions

AI assistance is welcome when used transparently and the contributor verifies all output. Attribute the tool/model accurately; never claim a model or person did work it did not do. AI agents must read `AGENTS.md`, stay inside the approved phase and never submit to the competition on the creator's behalf.
