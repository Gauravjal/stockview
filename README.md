# StockView

StockView is a React stock dashboard backed by a Spring Boot API. Stock data requests are sent to the backend, which uses Finnhub for search, quotes, company profiles and news, and Alpha Vantage for chart history. Provider credentials stay on the server and are never shipped to the browser.
<img width="3693" height="5437" alt="NotebookLM Mind Map (1)" src="https://github.com/user-attachments/assets/02c08588-719f-4a44-8455-e61c27639f4f" />


## Run locally

Requirements: Java 17+, Maven, Node.js/npm, Docker, and a Finnhub API key for live stock data.

1. Create a local YAML secrets file and generate a private JWT signing key:

   ```sh
   cp .secrets.example.yml .secrets.yml
   openssl rand -base64 32
   ```

   Paste the generated key as `jwt-secret` in `.secrets.yml`, add your Finnhub key as `finnhub-api-key`, and your Alpha Vantage key as `alpha-vantage-api-key`. This local secrets file is ignored by git; do not commit it.

2. Start MongoDB:

   ```sh
   docker compose up -d mongodb
   ```

3. Install frontend dependencies and start both services:

   ```sh
   npm install
   npm install --prefix client
   npm run dev
   ```

   Open <http://localhost:3000>. The React development server proxies `/api` requests to Spring Boot at `http://localhost:8080`.

Without `finnhub-api-key`, the app and account APIs can still start, but stock-data endpoints return `503 Service Unavailable`.
Without `alpha-vantage-api-key`, chart data returns `503 Service Unavailable`.

The backend uses bounded, in-memory Caffeine caches for Finnhub responses: quotes
expire after 30 seconds, searches and news after 5 minutes, Alpha Vantage daily candles after 15
minutes, and company profiles after 24 hours. Additional stock datasets are
cached for 15 minutes, except market status (30 seconds). Caches are per backend
instance and are cleared on restart; provider failures are not cached.
Stock search updates as you type with a short debounce. Successful search lists
are also cached in the browser's memory for five minutes.

The **Stock data** tab loads one dataset at a time: financial metrics, peers,
recommendations, earnings, filings, reported financials, insider activity,
lobbying, government spending, patents, visa applications, market status,
holidays, exchange symbols, market news, and earnings, IPO and FDA calendars.
Filters default to US exchanges and recent date ranges. Coverage, history, and
access depend on the Finnhub account and dataset. Alpha Vantage's free daily
series contains the latest 100 trading days; longer daily history requires a
premium subscription and is not requested by this app. Live trade
streaming is not yet implemented.

## API

- `GET /api/stocks/search?q=AAPL`
- `GET /api/stocks/{symbol}/quote`
- `GET /api/stocks/{symbol}/profile`
- `GET /api/stocks/{symbol}/candles?from=2025-01-01&to=2025-12-31`
- `GET /api/stocks/{symbol}/news`
- `GET /api/stock-features/companies/{symbol}/{feature}` for company datasets
- `GET /api/stock-features/market/{feature}` for market datasets
- `POST /api/users` and `POST /api/auth` for registration and login
- `GET /api/auth` and `PUT /api/users/stocks` for authenticated account data
- `/api/profile` for profiles and profile updates

The backend preserves the existing MongoDB `users` and `profiles` collections. User passwords are BCrypt hashes, and the API accepts the existing `x-auth-token` header.
