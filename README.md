# Nepal Gold Price API

A Node.js API that provides latest gold and silver prices in Nepal through web scraping and fallback APIs.

## Features

- Latest Nepal gold prices
- Silver prices
- Web scraping from FNGSGJA
- Fallback API support
- In-memory caching
- Express REST API
- JSON responses

## Tech Stack

- Node.js
- Express.js
- Axios
- Cheerio

## Installation

Clone repository:

```bash
git clone https://github.com/YOUR_USERNAME/nepal-gold-price-api.git
```

Go into project:

```bash
cd nepal-gold-price-api
```

Install dependencies:

```bash
npm install
```

Run server:

```bash
node server.js
```

## API Endpoints

### Home

```http
GET /
```

### Latest Prices

```http
GET /api/prices/latest
```

### Health Check

```http
GET /api/health
```
## Live API

Base URL:

```txt
https://nepal-gold-price-api.onrender.com


## Example Response

```json
{
  "success": true,
  "source": "FNGSGJA",
  "currency": "NPR",
  "prices": {
    "fine_gold": {
      "per_tola": 302900
    },
    "silver": {
      "per_tola": 5695
    }
  }
}
```

## Project Structure

```txt
.
├── server.js
├── package.json
├── package-lock.json
├── README.md
└── .gitignore
```

## Future Improvements

- PostgreSQL storage
- Historical price tracking
- Cron jobs
- Swagger documentation
- Docker support
- Frontend dashboard

## License

MIT