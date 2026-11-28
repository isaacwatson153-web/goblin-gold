// Vercel serverless function for WoW Forever auction snapshots.
// Battle.net credentials must remain server-side.
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=180, stale-while-revalidate=300");
  const clientId = process.env.BLIZZARD_CLIENT_ID;
  const clientSecret = process.env.BLIZZARD_CLIENT_SECRET;
  if (!clientId || !clientSecret) return res.status(503).json({ error: "Set BLIZZARD_CLIENT_ID and BLIZZARD_CLIENT_SECRET in your hosting environment." });
  const rulesetId = String(req.query.rulesetId || "2");
  const houseId = String(req.query.houseId || "110");
  const itemId = String(req.query.itemId || "");
  const mode = String(req.query.mode || "item");
  if (!["1", "2", "3", "15"].includes(rulesetId)) return res.status(400).json({ error: "Invalid WoW Forever ruleset." });
  if (mode === "item" && !/^\d+$/.test(itemId)) return res.status(400).json({ error: "A numeric itemId is required." });
  if (mode !== "index" && !/^\d+$/.test(houseId)) return res.status(400).json({ error: "A numeric auction house ID is required." });
  try {
    const tokenResponse = await fetch("https://oauth.battle.net/token", {
      method: "POST",
      headers: { "Authorization": "Basic " + Buffer.from(`${clientId}:${clientSecret}`).toString("base64"), "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=client_credentials"
    });
    if (!tokenResponse.ok) return res.status(502).json({ error: "Battle.net authentication failed." });
    const { access_token } = await tokenResponse.json();
    const host = "https://us.api.blizzard.com";
    const namespace = "dynamic-forever-us";
    const headers = { Authorization: `Bearer ${access_token}` };
    if (mode === "search") {
      const q = String(req.query.q || "").trim();
      const page = Math.max(1, Math.min(20, Number(req.query.page) || 1));
      if (q.length < 2) return res.status(400).json({ error: "Enter at least 2 letters to search item names." });
      const params = new URLSearchParams({
        "name.en_US": q,
        "_page": String(page),
        "_pageSize": "20",
        "_sort": "id:asc"
      });
      const searchUrl = `${host}/data/wow/search/item?${params.toString()}&namespace=static-forever-us&locale=en_US`;
      const searchResponse = await fetch(searchUrl, { headers });
      const searchData = await searchResponse.json();
      if (!searchResponse.ok) return res.status(searchResponse.status).json({ error: "WoW Forever item search failed.", details: searchData });
      const results = (searchData.results || []).map(entry => {
        const item = entry.data || entry;
        const rawName = item.name;
        const name = typeof rawName === "string"
          ? rawName
          : rawName && typeof rawName === "object"
            ? (rawName.en_US || rawName.en_GB || rawName.enUS || Object.values(rawName).find(value => typeof value === "string"))
            : "";
        return { id: Number(item.id), name };
      }).filter(item => Number.isInteger(item.id) && typeof item.name === "string" && item.name.length > 0);

      // Retrieve official Blizzard item icons for this search page.
      let nextIcon = 0;
      const iconWorkers = Array.from({ length: Math.min(5, results.length) }, async () => {
        while (nextIcon < results.length) {
          const current = results[nextIcon++];
          try {
            const [mediaResponse, itemResponse] = await Promise.all([
              fetch(host + "/data/wow/media/item/" + current.id + "?namespace=static-forever-us&locale=en_US", { headers }),
              fetch(host + "/data/wow/item/" + current.id + "?namespace=static-forever-us&locale=en_US", { headers })
            ]);
            if (mediaResponse.ok) {
              const media = await mediaResponse.json();
              current.icon = media.assets?.find(asset => asset.key === "icon")?.value || media.assets?.[0]?.value || "";
            }
            if (itemResponse.ok) {
              const detail = await itemResponse.json();
              current.quality = detail.quality?.type || "COMMON";
            }
          } catch {
            current.icon = "";
            current.quality = "COMMON";
          }
        }
      });
      await Promise.all(iconWorkers);

      return res.status(200).json({
        results,
        page,
        pageSize: 20,
        total: searchData.page?.total || searchData.total || null,
        source: "Blizzard Battle.net static-forever-us"
      });
    }
    if (mode === "index") {
      const indexUrl = `${host}/data/wow/ruleset/${rulesetId}/auctions/index?namespace=${namespace}&locale=en_US`;
      const indexResponse = await fetch(indexUrl, { headers });
      const indexData = await indexResponse.json();
      if (!indexResponse.ok) return res.status(indexResponse.status).json({ error: "Could not load the Forever auction-house index.", details: indexData });
      return res.status(200).json(indexData);
    }
    const base = `${host}/data/wow/ruleset/${rulesetId}/auctions/${houseId}`;
    const [listingResponse, commodityResponse] = await Promise.all([
      fetch(`${base}?namespace=${namespace}&locale=en_US`, { headers }),
      fetch(`${base}/commodities?namespace=${namespace}&locale=en_US`, { headers })
    ]);
    const listings = listingResponse.ok ? await listingResponse.json() : {};
    const commodities = commodityResponse.ok ? await commodityResponse.json() : {};
    if (!listingResponse.ok && !commodityResponse.ok) return res.status(listingResponse.status).json({ error: "Both Forever auction endpoints failed. Check the ruleset and auction-house ID." });
    const matches = [];
    for (const auction of (listings.auctions || [])) {
      if (String(auction.item?.id) !== itemId) continue;
      const totalCopper = auction.buyout ?? auction.bid;
      if (Number.isFinite(totalCopper) && auction.quantity > 0) matches.push({ unitCopper: totalCopper / auction.quantity, quantity: auction.quantity });
    }
    for (const commodity of (commodities.auctions || [])) {
      if (String(commodity.item?.id) !== itemId) continue;
      if (Number.isFinite(commodity.unit_price)) matches.push({ unitCopper: commodity.unit_price, quantity: commodity.quantity || 1 });
    }
    const quantity = matches.reduce((sum, x) => sum + x.quantity, 0);
    const prices = matches.map(x => x.unitCopper).filter(Number.isFinite).sort((a,b) => a-b);
    return res.status(200).json({ result: {
      itemId: Number(itemId), rulesetId: Number(rulesetId), houseId: Number(houseId),
      priceCopper: prices.length ? prices[0] : null,
      medianCopper: prices.length ? prices[Math.floor(prices.length / 2)] : null,
      quantity, listings: matches.length, lastUpdated: new Date().toISOString(),
      source: "Blizzard Battle.net dynamic-forever-us"
    }});
  } catch (error) {
    return res.status(502).json({ error: "Could not retrieve WoW Forever auction data." });
  }
}