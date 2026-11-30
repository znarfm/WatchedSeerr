<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Tool Documentation (llms.txt)

Fetch for latest info/specs before implementation if needed:

- Drizzle ORM: https://orm.drizzle.team/llms.txt
- TanStack Table: https://tanstack.com/table/llms.txt
- Tailwind CSS: https://tailwindcss.com/docs/llms.txt
- shadcn/ui: https://ui.shadcn.com/llms.txt
- React: https://react.dev/llms.txt

## Environment & Tooling Quirk (Mise Node / pnpm)

`pnpm` and `node` are managed by `mise` on this host. Non-login subshells or sandboxed runs will not find them in `$PATH` by default.

When running terminal commands, always prefix with the exact binary path or prepend `$PATH`:

```bash
export PATH="/home/nard/.local/share/mise/installs/node/latest/bin:/home/nard/.local/share/mise/installs/pnpm/latest:$PATH"
```

- Package manager is **pnpm**, not bun.
- Do not use `bun add` or `bun test`.
- Run tests using `./node_modules/.bin/tsx --test tests/*.test.ts`.
