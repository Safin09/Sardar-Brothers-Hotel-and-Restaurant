# Sardar Hotel — Restaurant Sales, Production Cost & Profit Management System

A full-stack, local-first financial tracking and operations management web application built for a local food business in Bangladesh. It tracks daily food production, item-wise sales, production costs, cost of goods sold (COGS), additional operating expenses, gross & net profit, monthly & yearly reports, digital/PDF menu uploads, and full bilingual support (**English** & **বাংলা**).

## Key Features

- **Dashboard Overview**: Real-time KPI cards (Today's / Selected Period Total Sales, Revenue, Production Cost, Gross Profit, Net Profit, Items Sold, Monthly & Yearly Revenue/Cost/Profit) with interactive Recharts visualizations and date filters (*Today, Yesterday, Last 7 Days, This Month, Last Month, This Year, Custom Date Range*).
- **Food Item Management**: Add, edit, delete, search, filter, and toggle availability for menu items with optional images, categories, and automatic `Expected Profit Per Unit = Selling Price - Production Cost`.
- **Daily Production & Sales Entry**: Enter daily produced, sold, and wastage/discarded quantities for each item. Prevents sold quantities from exceeding produced quantities unless explicitly overridden, supports multiple batches on the same date without duplicates, and **locks historical unit cost & selling price snapshots** per transaction.
- **Expenses & Financial Management**: Track salaries, electricity, gas, rent, transportation, packaging, and other expenses, computing `Net Profit = Gross Profit - Additional Expenses` without double-counting production costs.
- **Transaction History**: Search, filter by exact date or month/year, inspect historical snapshots, edit entries, delete with confirmation, and export UTF-8 CSV.
- **Monthly & Yearly Financial Reports**: Comprehensive item-wise and month-by-month financial breakdowns, interactive charts, printable A4 reports, and UTF-8 BOM CSV exports.
- **Restaurant Menu Upload & Preview**: Upload, preview inline or fullscreen, replace, download, or delete PDF, JPG, JPEG, or PNG restaurant menus independently from item pricing.
- **Bilingual UI (English & বাংলা)**: One-click language switching in the top bar with bundled **Hind Siliguri** Bangla typography and persistent language state in SQLite + localStorage. Custom food item names remain verbatim as entered.
- **Local SQLite Persistence, Backup & Restore**: All records persist in a local SQLite database (`prisma/dev.db`) with atomic `.db` backup download (`VACUUM INTO`), validated `.db` restore, and demo data management.

## Technology Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui (Radix UI), Lucide React, Recharts, React Hook Form + Zod
- **Backend**: Node.js, Express.js, Multer, Zod
- **Database & ORM**: SQLite + Prisma ORM
- **Timezone & Currency**: `Asia/Dhaka` (UTC+6), Bangladeshi Taka (`BDT` / `৳`)

## Setup & Installation

1. **Install dependencies**:
   ```bash
   npm install
   ```
   *(On Windows PowerShell if script execution policy blocks `npm`, use `npm.cmd` and `npx.cmd`.)*

2. **Configure environment** (already pre-configured in `.env`):
   ```env
   DATABASE_URL="file:./dev.db"
   PORT=4000
   NODE_ENV=development
   ```

3. **Run database migrations & generate Prisma client**:
   ```bash
   npx prisma migrate deploy
   npx prisma generate
   ```

4. **Seed initial sample demo data** (Chicken Samosa, Normal Singara, Vegetable Roll + sample entries & expenses):
   ```bash
   npm run db:seed
   ```
   *(Demo records are clearly flagged in the UI and can be cleared anytime from **Settings → Sample Demo Data Management**.)*

## Running the Application

### Development Mode (Hot Reload)
Starts both the Express API server (`http://localhost:4000`) and Vite frontend (`http://localhost:5173`):
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

### Production Mode (Single Local Server)
Build the frontend bundle and server TypeScript output, then run:
```bash
npm run build
npm start
```
Open `http://localhost:4000` in your browser.

## Verification & Testing

Run TypeScript checks and automated unit + API integration tests:
```bash
npm run typecheck
npm test
```

## Financial Calculation Rules

- **Total Production Cost** = `Produced Quantity × Production Cost Per Unit`
- **Cost of Goods Sold (COGS)** = `Sold Quantity × Production Cost Per Unit`
- **Total Sales Revenue** = `Sold Quantity × Selling Price Per Unit`
- **Gross Profit** = `Total Sales Revenue - Cost of Goods Sold`
- **Unsold Quantity** = `max(0, Produced Quantity - Sold Quantity)`
- **Net Profit** = `Gross Profit - Additional Operating Expenses`
