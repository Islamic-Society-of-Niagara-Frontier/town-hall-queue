# SaaS Starter - Production-Ready Multi-User Application

## Project Context
Full-stack SaaS app with user authentication, CRUD operations, and billing structure. Built for production deployment on Netlify with Supabase backend.

## Tech Stack
- **Frontend**: React + TypeScript (Next.js App Router)
- **Styling**: Tailwind CSS
- **Backend**: Supabase (Postgres, Auth, RLS, Storage)
- **Hosting**: Netlify
- **Testing**: Jest, React Testing Library, Playwright, k6

## Project Structure
- `/src/components` - React components
- `/src/lib/supabase.ts` - Supabase client config
- `/src/hooks` - Custom React hooks including auth
- `/supabase` - Database schema and migrations
- `/__tests__` - Test files

## Key Commands
```bash
# Development
npm run dev           # Start dev server
npm run build         # Build for production

# Testing
npm test              # Unit & integration tests
npm run test:e2e      # Playwright E2E tests
npm run test:load     # k6 load tests

# Database
# Run SQL in Supabase SQL Editor (don't modify migrations directly)
```

## Environment Variables
Required in `.env` and Netlify:
- `VITE_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY` or `NEXT_PUBLIC_SUPABASE_ANON_KEY`

## Critical Rules
**IMPORTANT**: 
- Never hardcode secrets - always use environment variables
- Database changes MUST include RLS policies
- All auth-protected routes must verify `auth.uid()`
- Run tests before committing

## Workflow Patterns

### For New Features
1. Plan: Outline approach and database changes
2. Schema: Update Supabase SQL if needed (include RLS)
3. Code: Implement with small, focused changes
4. Test: Add/update tests for new behavior
5. Verify: Run full test suite

### For Complex Tasks
Ask clarifying questions before coding. Draft detailed plan for architectural changes.

## Testing Strategy
- **Unit tests**: Small functions, hooks, components (Jest + RTL)
- **Integration tests**: Multi-component flows with mocked Supabase
- **E2E tests**: Critical user journeys (signup → CRUD → logout)
- **Load tests**: API endpoints under realistic load

See @docs/testing-guide.md for detailed testing patterns.

## Skills Available
- `/init` to bootstrap CLAUDE.md
- Custom skills in `.claude/skills/` for specialized workflows

## Project-Specific Notes
- Supabase RLS enforces user_id = auth.uid() on all tables
- Use small helper functions for Supabase queries
- Protected routes redirect to /login when unauthenticated
- Build creates single-file artifacts for HTML/React (no separate CSS/JS)

## Documentation
Generate `Explainer-For.md` after project completion covering:
- Technical architecture and decisions
- Codebase structure and connections
- Lessons learned, bugs encountered, solutions
- Best practices and pitfalls to avoid

Analyze all the tasks and ask for all permissions and keys upfront