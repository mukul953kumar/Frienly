# Friendzy

Fair, mobile-first social connection and dating platform with strictly separated **Friend Mode** and **Dating Mode**, approximate location privacy, and zero gender-based paywalls.

## Workspace Structure

- `apps/web` — Next.js App Router, TypeScript, Tailwind CSS, Socket.IO client
- `apps/api` — Node.js, Express, TypeScript, Prisma ORM, PostgreSQL (Neon), Socket.IO

## Local Setup

1. Install dependencies from the repository root:
   ```bash
   npm install
   ```
2. Configure environment files:
   - Copy `apps/api/.env.example` to `apps/api/.env` and set your Neon `DATABASE_URL`
   - Copy `apps/web/.env.example` to `apps/web/.env.local`
3. Push schema & seed initial interests/admin:
   ```bash
   npm --workspace=@friendzy/api run prisma:generate
   npm --workspace=@friendzy/api run prisma:push
   npm --workspace=@friendzy/api run prisma:seed
   ```
4. Run development servers:
   ```bash
   npm run dev:api
   npm run dev:web
   ```

## Verification

- Backend unit & API tests: `npm --workspace=@friendzy/api run test`
- Workspace TypeScript check: `npm run typecheck`
- Production builds: `npm run build`

## Deployment

- **Frontend (`apps/web`)**: Deploy to Vercel with root directory `apps/web` and `NEXT_PUBLIC_API_URL` pointing to your backend `/api/v1`.
- **Backend (`apps/api`)**: Deploy to a persistent Node host supporting WebSockets (Render, Railway, Fly.io) with `DATABASE_URL`, `CORS_ORIGIN`, `NODE_ENV=production`, and `COOKIE_NAME`.
