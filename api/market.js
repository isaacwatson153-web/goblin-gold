export default async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
  const key = process.env.UNDERMINE_API_KEY;
  if (!key) return res.status(503).json({ error: "Live pricing is not configured. Add UNDERMINE_API_KEY in your hosting environment variables." });
  const { itemId, type = "commodity", region = "us", realm = "frostmourne" } = req.query;
  if (!/^\d+$/.test(String(itemId || ""))) return res.status(400).json({ error: "A numeric itemId is required." });
  if (!["commodity", "item"].includes(type)) return res.status(400).json({ error: "Unsupported market type." });
  if (!["us", "eu", "kr", "tw"].includes(region)) return res.status(400).json({ error: "Unsupported region." });
  const path = type === "commodity"
    ? `/v1/region/${region}/commodities/${itemId}/now.json`
    : `/v1/realm/${region}/${encodeURIComponent(String(realm).toLowerCase())}/items/${itemId}/now.json`;
  try {
    const upstream = await fetch(`https://api.undermine.exchange${path}`, {
      headers: { Authorization: `ApiKey ${key}`, "Accept-Encoding": "gzip" }
    });
    const body = await upstream.json();
    if (!upstream.ok) return res.status(upstream.status).json({ error: body?.error || `Upstream market API returned ${upstream.status}.`, details: body });
    return res.status(200).json(body);
  } catch (error) {
    return res.status(502).json({ error: "Could not reach the pricing provider." });
  }
}