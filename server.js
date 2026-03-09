// server.js
const express = require("express");
const puppeteer = require("puppeteer");
const cors = require("cors");

const app = express();
app.use(cors()); // autorise les appels depuis ton app Claude
app.use(express.json());

app.get("/health", (req, res) => res.json({ status: "ok" }));

app.post("/fetch-offer", async (req, res) => {
  const { url } = req.body;
  if (!url) return res.status(400).json({ error: "URL manquante" });

  let browser;
  try {
    browser = await puppeteer.launch({
      headless: "new",
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
        "--no-first-run",
        "--no-zygote",
        "--single-process",
      ],
    });

    const page = await browser.newPage();

    // Simuler un vrai navigateur humain
    await page.setUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    );
    await page.setExtraHTTPHeaders({ "Accept-Language": "fr-FR,fr;q=0.9" });

    // Charger la page et attendre que le JS s'exécute
    await page.goto(url, { waitUntil: "networkidle2", timeout: 20000 });

    // Attendre un peu plus pour les sites lents (HelloWork etc.)
    await new Promise(r => setTimeout(r, 2000));

    // Extraire tout le texte visible de la page
    const text = await page.evaluate(() => {
      // Supprimer les éléments inutiles
      const remove = ["script", "style", "nav", "footer", "header", "iframe", "noscript"];
      remove.forEach(tag => document.querySelectorAll(tag).forEach(el => el.remove()));

      // Cibler la zone de l'offre si possible
      const selectors = [
        "[class*='job-description']",
        "[class*='offer-description']",
        "[class*='description']",
        "[class*='job-detail']",
        "main",
        "article",
        "body",
      ];

      for (const sel of selectors) {
        const el = document.querySelector(sel);
        if (el) {
          const t = el.innerText.trim();
          if (t.length > 200) return t;
        }
      }
      return document.body.innerText;
    });

    res.json({ text: text.slice(0, 8000) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (browser) await browser.close();
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`✅ Serveur lancé sur le port ${PORT}`));
