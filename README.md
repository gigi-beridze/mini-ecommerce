A full-stack e-commerce application

## Local Setup Instructions

### Prerequisites
- **Node.js** (v22+)
- **pnpm** (`corepack enable`)
- **Docker** (required for PostgreSQL)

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
