# Wallet & Interest Service

A Node.js/TypeScript service implementing:
-Task A: Idempotent wallet transfers with race condition handling
-Task B: Daily interest calculation at 27.5% per annum with precise decimal math

## Features

### Task A: Idempotent Wallet Transfers
- `/transfer` endpoint with idempotency key support
- Race condition handling using database-level locks
- PENDING transaction state before processing
- Prevents double-spending
- Atomic transactions with rollback on failure

### Task B: Interest Calculator
- Daily interest calculation (27.5% per annum)
- Precise decimal math using `decimal.js` (no floating-point errors)
- Leap year handling (365 vs 366 days)
- Compound interest over date ranges
- Full test coverage including edge cases

## Tech Stack

- Runtime: Node.js 18+
- Language: TypeScript
- Framework: Express.js
- ORM: Sequelize
- Database: PostgreSQL
- Testing: Jest
- Decimal Precision: decimal.js

## Prerequisites

- Node.js >= 18.0.0
- PostgreSQL >= 12.0
- npm or yarn

## Installation

### 1. Clone the repository
```bash
git clone <repository-url>
cd wallet-interest-service
```

### 2. Install dependencies
```bash
npm install
```

### 3. Configure environment
Create a `.env` file in the root directory:
```env
NODE_ENV=development
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=wallet_service
DB_USER=postgres
DB_PASSWORD=your_password_here
```

### 4. Create databases
```bash
# Development database
npx sequelize-cli db:create

# Test database
npm run db:create:test
```

### 5. Run migrations
```bash
# Development
npm run migrate

# Test
npm run migrate:test
```

## Running the Application

### Development Mode
```bash
npm run dev
```
Server will start on `http://localhost:3000`

### Production Build
```bash
npm run build
npm start
```

## API Endpoints

### Wallet Management

#### Create Wallet
```http
POST /api/wallets
Content-Type: application/json

{
  "userId": "alice",
  "initialBalance": "1000.00",
  "currency": "NGN"
}
```

#### Get Wallet
```http
GET /api/wallets/:userId
```

### Transfers

#### Process Transfer
```http
POST /api/transfer
Content-Type: application/json

{
  "fromUserId": "alice",
  "toUserId": "feranmi",
  "amount": "100.00",
  "idempotencyKey": "unique-key-123",
  "description": "Payment for services"
}
```
Idempotenc: Sending the same request with the same `idempotencyKey` multiple times will return the same result without processing the transfer again.

#### Get Transaction
```http
GET /api/transfer/:transactionId
```

### Interest Calculation

#### Calculate Daily Interest
```http
POST /api/interest/calculate/:walletId
Content-Type: application/json

{
  "date": "2025-01-15"  // Optional, defaults to today
}
```

#### Calculate Interest for Date Range
```http
POST /api/interest/calculate-range/:walletId
Content-Type: application/json

{
  "startDate": "2025-01-01",
  "endDate": "2025-01-31"
}
```

#### Get Interest History
```http
GET /api/interest/:walletId?startDate=2025-01-01&endDate=2025-01-31
```

#### Get Total Interest Earned
```http
GET /api/interest/:walletId/total
```

#### Batch Calculate Interest
```http
POST /api/interest/batch-calculate
Content-Type: application/json

{
  "walletIds": ["wallet-id-1", "wallet-id-2"],
  "date": "2025-01-15"  // Optional
}
```

## Testing

### Run All Tests
```bash
npm test
```

### Run Tests in Watch Mode
```bash
npm run test:watch
```

### Generate Coverage Report
```bash
npm run test:coverage
```

Coverage report will be generated in the `coverage/` directory. Open `coverage/index.html` in your browser to view detailed coverage.

### Test Structure
-Unit Test: `src/__tests__/unit/`
  - `InterestService.test.ts`: Tests for interest calculation logic
  - `TransferService.test.ts`: Tests for transfer idempotency and race conditions
-Integration Test: `src/__tests__/integration/`
  - `api.test.ts`: End-to-end API tests

## Project Structure
```
wallet-interest-service/
├── src/
│   ├── __tests__/
│   │   ├── integration/
│   │   │   └── api.test.ts
│   │   ├── unit/
│   │   │   ├── InterestService.test.ts
│   │   │   └── TransferService.test.ts
│   │   └── setup.ts
│   ├── config/
│   │   ├── config.js
│   │   └── database.ts
│   ├── controllers/
│   │   ├── InterestController.ts
│   │   └── TransferController.ts
│   ├── middleware/
│   │   ├── errorHandler.ts
│   │   └── validation.ts
│   ├── migrations/
│   │   ├── XXXXXX-create-wallets-table.js
│   │   ├── XXXXXX-create-transactions-table.js
│   │   └── XXXXXX-create-interest-records-table.js
│   ├── models/
│   │   ├── index.ts
│   │   ├── InterestRecord.ts
│   │   ├── Transaction.ts
│   │   └── Wallet.ts
│   ├── routes/
│   │   ├── interestRoutes.ts
│   │   ├── transferRoutes.ts
│   │   └── walletRoutes.ts
│   ├── services/
│   │   ├── InterestService.ts
│   │   └── TransferService.ts
│   ├── utils/
│   │   └── errors.ts
│   ├── app.ts
│   └── server.ts
├── .env
├── .env.example
├── .gitignore
├── jest.config.js
├── package.json
├── README.md
└── tsconfig.json
```

## Key Implementation Details

### Task A: Idempotency & Race Conditions
Idempotency Key: Every transfer requires a unique `idempotencyKey`. Duplicate requests with the same key return the original result without re-processing.
Race Condition Handling:
- Database-level row locks (`LOCK.UPDATE`)
- Consistent lock ordering (alphabetical by user_id) to prevent deadlocks
- Transactions with READ_COMMITTED isolation level
- PENDING state created before balance updates
Example Flow:
1. Check for existing transaction with same idempotency key
2. Start database transaction
3. Lock wallet rows (in consistent order)
4. Create PENDING transaction record
5. Validate balances
6. Update balances
7. Mark transaction as COMPLETED
8. Commit transaction

### Task B: Interest Calculation
Formula: `Daily Interest = Principal × (Annual Rate / 100) / Days in Year`
Precision:
- Uses `decimal.js` for all calculations
- Configured for 50-digit precision
- No floating-point errors
- Results stored with 10 decimal places
Leap Year Handlin:
- Regular year: 365 days
- Leap year: 366 days
- Automatically detected based on calculation date
Example Calculation:
```
Principal: 10,000.00
Annual Rate: 27.5%
Year: 2025 (365 days)

Daily Rate = 27.5 / 100 / 365 = 0.0007534247...
Daily Interest = 10,000 × 0.0007534247... = 7.5342465753

New Balance = 10,000.00 + 7.53 = 10,007.53 (rounded to 2 decimals for wallet)
```

## Database Schema

### Wallets Table
```sql
id              UUID PRIMARY KEY
user_id         VARCHAR UNIQUE NOT NULL
balance         DECIMAL(20,2) NOT NULL
currency        VARCHAR(3) DEFAULT 'NGN'
created_at      TIMESTAMP
updated_at      TIMESTAMP
```

### Transactions Table
```sql
id              UUID PRIMARY KEY
idempotency_key VARCHAR UNIQUE NOT NULL
from_wallet_id  UUID REFERENCES wallets(id)
to_wallet_id    UUID REFERENCES wallets(id)
amount          DECIMAL(20,2) NOT NULL
status          ENUM('PENDING', 'COMPLETED', 'FAILED')
description     TEXT
created_at      TIMESTAMP
updated_at      TIMESTAMP
```

### Interest Records Table
```sql
id                UUID PRIMARY KEY
wallet_id         UUID REFERENCES wallets(id)
calculation_date  DATE NOT NULL
principal_amount  DECIMAL(20,10) NOT NULL
interest_earned   DECIMAL(20,10) NOT NULL
annual_rate       DECIMAL(5,2) DEFAULT 27.50
is_leap_year      BOOLEAN
created_at        TIMESTAMP
updated_at        TIMESTAMP

UNIQUE(wallet_id, calculation_date)
```

## Scripts
```json
{
  "dev": "Start development server with hot reload",
  "build": "Compile TypeScript to JavaScript",
  "start": "Run production server",
  "test": "Run all tests",
  "test:watch": "Run tests in watch mode",
  "test:coverage": "Run tests with coverage report",
  "migrate": "Run database migrations",
  "migrate:undo": "Undo last migration",
  "migrate:test": "Run migrations on test database",
  "db:create:test": "Create test database",
  "db:reset": "Drop, create, and migrate development database",
  "db:reset:test": "Drop, create, and migrate test database"
}
```

## Troubleshooting

### Database Connection Issues
```bash
# Check PostgreSQL is running
psql --version

# Test connection
psql -U postgres -h localhost -p 5432
```

### Migration Issues
```bash
# Reset database
npm run db:reset

# For test database
npm run db:reset:test
```

### Test Failures
```bash
# Ensure test database is setup
npm run db:create:test
npm run migrate:test

# Run tests with verbose output
npm test -- --verbose

# Run tests with coverage
npm test -- --coverage
```

## Architecture Decisions

1.Decimal.js over native numbers: Ensures financial precision
2.Sequelize ORM: Type-safe database operations with TypeScript support
3.Database-level locks: More reliable than application-level locks for race conditions
4.Idempotency key: Industry standard for preventing duplicate operations
5.Separate test database: Prevents test data from polluting development data



## Author

Oluwaferanmi Adeoye