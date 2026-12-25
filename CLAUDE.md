# Personal Development App
- Read docs/PLAN.md before any work. It is the source of truth.
- Page builders: docs/FOUNDATION.md lists the shared code that already exists.
- Section 12a lists limits that always apply. Never push, deploy, link or log in
  to a real service unless Shyam asks for that exact step.
- During the overnight run, follow section 12d instead of asking questions.
- Never commit or print secrets. Never send physique photos to an AI service.
- Every screen must pass the screenshot check in section 12c.
- Explain finished work to Shyam in plain words, including why.
- Commands: `npm run dev`, `npm test`, `npm run lint`, `npm run typecheck`,
  `npm run screenshot`, `npm run build`
- Practice database: `npm run db:start`, `npm run db:stop`. Only the lead may run
  `npm run db:reset`, and never while page builders are running (section 12a).
- In a worktree: run `npm ci` first, then set your own port, for example
  `PORT=3101 npm run dev` or `PORT=3101 npm run screenshot`.
- To screenshot against a dev server that is already open in this folder:
  `REUSE_SERVER=1 npm run screenshot`.
- Use `127.0.0.1` in addresses, not `localhost`.

@AGENTS.md
