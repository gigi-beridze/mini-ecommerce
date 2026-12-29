# Mini E-commerce & Checkout App

A full-stack e-commerce application with product catalog, cart management, checkout flow, orders, and ACID-backed inventory protection.

## Requirements Checklist
- **Complete source code:** Monorepo structure (`apps/web` for frontend, `apps/api` for backend).
- **README with setup instructions:** Detailed steps below.
- **Tests:** Comprehensive integration and unit test suite using Vitest (`pnpm test`).
- **Database migrations:** Located in `apps/api/prisma/migrations/`.
- **Clear local instructions:** Step-by-step commands to get up and running quickly.

---

## Local Setup Instructions

### Prerequisites
- **Node.js** (v22+)
- **pnpm** (`corepack enable`)
- **Docker Desktop** (required for PostgreSQL)

### Step-by-Step Guide
Run all commands from the project root:

1. **Install dependencies:**
   ```bash
   pnpm install
   ```

2. **Configure environment variables:**
   ```bash
   cp apps/api/.env.example apps/api/.env
   ```

3. **Start PostgreSQL database:**
   ```bash
   pnpm db:up
   ```

4. **Run database migrations & seed product catalog:**
   ```bash
   pnpm db:deploy
   pnpm db:seed
   ```

5. **Start the application (API + Frontend):**
   ```bash
   pnpm dev
   ```

- **Frontend:** http://localhost:5173
- **API:** http://localhost:3000

---

## Testing

To run the test suite:
```bash
pnpm test
```
