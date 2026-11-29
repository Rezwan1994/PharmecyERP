# Pharmacy Manager (PostgreSQL + Node.js + React)

Full-stack Pharmacy Management System converted from C# (.NET) / SQLite to **PostgreSQL**, **Node.js (Express)**, and **React (Vite + Tailwind CSS)**.

## Features
- **POS Billing with FEFO (First-Expired, First-Out):** Automatically allocates stock from the earliest expiring valid batch. Supports quick keyboard entry like `napa*10`.
- **Inventory & Batch Management:** Track purchase cost, selling price, batch numbers, expiry dates, and stock adjustment audit logs.
- **Expiry & Low-Stock Alerts:** Instant visual indicators for out-of-stock, low-stock, expiring soon (<= 90 days), and expired batches with one-click write-off.
- **Reports & Print/PDF:** Daily sales & profit, stock valuation, expiry report, low-stock list, and stock correction logs.
- **Automated Backup:** Scheduled daily ZIP snapshots of the database with optional SMTP email delivery and retry queue.
- **Bilingual UI:** Seamless switching between Bengali (বাংলা) and English.

## Setup Instructions

### 1. Database Setup (PostgreSQL)
1. Create a database named `pharmacy_db`:
   ```sql
   CREATE DATABASE pharmacy_db;
   ```
2. Run the schema script:
   ```bash
   psql -U postgres -d pharmacy_db -f database/schema.sql
   ```

### 2. Backend Setup (Node.js)
```bash
cd backend
cp .env.example .env
# Edit .env and set your PostgreSQL credentials in DATABASE_URL
npm install
npm run dev
```
The API server runs on `http://localhost:5057`.

### 3. Frontend Setup (React)
```bash
cd frontend
npm install
npm run dev
```
The frontend runs on `http://localhost:5173` and proxies `/api` requests to the backend.
