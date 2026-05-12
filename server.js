const express = require("express");
const axios = require("axios");
const cheerio = require("cheerio");

const app = express();
const PORT = process.env.PORT || 3000;

const PRIMARY_URL = "https://www.fngsgja.org.np/";
const FALLBACK_API =
  "https://gold-silver.sabinmagar.com.np/wp-json/v1/metal-prices/";

let cachedData = null;
let cachedAt = null;

const CACHE_TIME = 5 * 60 * 1000; // 5 minutes

function cleanPrice(value) {
  if (!value || value.includes("-")) return null;

  const cleaned = value.replace(/NRs\.?/gi, "").replace(/,/g, "").trim();

  const number = Number(cleaned);
  return Number.isNaN(number) ? null : number;
}

function isCacheValid() {
  if (!cachedData || !cachedAt) return false;
  return Date.now() - cachedAt < CACHE_TIME;
}

async function scrapeFNGSGJA() {
  const response = await axios.get(PRIMARY_URL, {
    timeout: 10000,
    headers: {
      "User-Agent": "Mozilla/5.0",
    },
  });

  const $ = cheerio.load(response.data);
  const text = $("body").text().replace(/\s+/g, " ");

  const dateMatch = text.match(/(\d{1,2}\s+[A-Za-z]+\s+\d{4},\s+[A-Za-z]+)/);

  const fineGoldMatch = text.match(
    /FINE GOLD\s*Per 1 tola:\s*NRs\.?\s*([\d,]+|-)\s*\/-/i
  );

  const fineGold10gMatch = text.match(
    /FINE GOLD.*?Per 10 gms\s*NRs\.?\s*([\d,]+|-)\s*\/-/i
  );

  const standardGoldMatch = text.match(
    /STANDARD GOLD\s*Per 1 tola:\s*NRs\.?\s*([\d,]+|-)\s*\/-/i
  );

  const standardGold10gMatch = text.match(
    /STANDARD GOLD.*?Per 10 gms\s*NRs\.?\s*([\d,]+|-)\s*\/-/i
  );

  const silverMatch = text.match(
    /SILVER\s*Per 1 tola:\s*NRs\.?\s*([\d,]+|-)\s*\/-/i
  );

  const silver10gMatch = text.match(
    /SILVER.*?Per 10 gms\s*NRs\.?\s*([\d,]+|-)\s*\/-/i
  );

  const result = {
    success: true,
    source: "FNGSGJA",
    scraped_from: PRIMARY_URL,
    date: dateMatch ? dateMatch[1] : null,
    currency: "NPR",
    unit: "tola",
    prices: {
      fine_gold: {
        per_tola: fineGoldMatch ? cleanPrice(fineGoldMatch[1]) : null,
        per_10_gram: fineGold10gMatch ? cleanPrice(fineGold10gMatch[1]) : null,
      },
      standard_gold: {
        per_tola: standardGoldMatch ? cleanPrice(standardGoldMatch[1]) : null,
        per_10_gram: standardGold10gMatch
          ? cleanPrice(standardGold10gMatch[1])
          : null,
      },
      silver: {
        per_tola: silverMatch ? cleanPrice(silverMatch[1]) : null,
        per_10_gram: silver10gMatch ? cleanPrice(silver10gMatch[1]) : null,
      },
    },
  };

  if (!result.prices.fine_gold.per_tola && !result.prices.silver.per_tola) {
    throw new Error("Scraping failed: price fields not found");
  }

  return result;
}

async function fetchFallbackAPI() {
  const response = await axios.get(FALLBACK_API, {
    timeout: 10000,
  });

  const prices = response.data.data[0];

  const chapawalGold = prices.find(
    (item) => item.metal.name === "Chapawal Gold"
  );

  const tejabiGold = prices.find((item) => item.metal.name === "Tejabi Gold");
  const silver = prices.find((item) => item.metal.name === "Silver");

  return {
    success: true,
    source: "Sabin Magar API fallback",
    scraped_from: FALLBACK_API,
    date: chapawalGold?.date || null,
    currency: "NPR",
    unit: "tola",
    prices: {
      fine_gold: {
        per_tola: chapawalGold ? cleanPrice(chapawalGold.price_per_tola) : null,
        per_10_gram: chapawalGold
          ? cleanPrice(chapawalGold.price_per_ten_gram)
          : null,
      },
      standard_gold: {
        per_tola: tejabiGold ? cleanPrice(tejabiGold.price_per_tola) : null,
        per_10_gram: tejabiGold
          ? cleanPrice(tejabiGold.price_per_ten_gram)
          : null,
      },
      silver: {
        per_tola: silver ? cleanPrice(silver.price_per_tola) : null,
        per_10_gram: silver ? cleanPrice(silver.price_per_ten_gram) : null,
      },
    },
  };
}

app.get("/", (req, res) => {
  res.json({
    message: "Nepal Gold Price API is running",
    endpoints: {
      latest: "/api/prices/latest",
      health: "/api/health",
    },
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    status: "ok",
    cache_available: cachedData ? true : false,
    cached_at: cachedAt ? new Date(cachedAt).toISOString() : null,
  });
});

app.get("/api/prices/latest", async (req, res) => {
  try {
    if (isCacheValid()) {
      return res.json({
        ...cachedData,
        cache: {
          served_from_cache: true,
          cached_at: new Date(cachedAt).toISOString(),
        },
      });
    }

    let data;

    try {
      data = await scrapeFNGSGJA();
    } catch (primaryError) {
      console.log("Primary scraping failed:", primaryError.message);

      try {
        data = await fetchFallbackAPI();
      } catch (fallbackError) {
        console.log("Fallback API failed:", fallbackError.message);

        if (cachedData) {
          return res.json({
            ...cachedData,
            warning: "Live sources failed. Serving last cached data.",
            cache: {
              served_from_cache: true,
              cached_at: new Date(cachedAt).toISOString(),
            },
          });
        }

        throw new Error("Both primary and fallback sources failed");
      }
    }

    cachedData = data;
    cachedAt = Date.now();

    res.json({
      ...data,
      cache: {
        served_from_cache: false,
        cached_at: new Date(cachedAt).toISOString(),
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch gold prices",
      error: error.message,
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});