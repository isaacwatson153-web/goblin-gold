# Goblin Gold

A free, hosted-ready World of Warcraft gold-making toolkit.

## Included in this starter

- Auction House lookup endpoint for Retail pricing through Undermine Exchange
- Experimental WoW Forever (Classic+) auction-house connector using Battle.net `dynamic-forever-us` rulesets
- Watchlist stored in the browser, with CSV export
- Profession profit calculator (including configurable Auction House cut)
- Gold-per-hour farming session log
- Starter farming database
- TSM item-ID/group planning helper
- Responsive dashboard and settings

## Deploy to Vercel

1. Create a free account at https://vercel.com/.
2. Create a GitHub repository and upload the contents of this folder, or import this folder using Vercel's CLI.
3. In Vercel, open **Project → Settings → Environment Variables**.
4. Add `UNDERMINE_API_KEY` with your API key from https://undermine.exchange/api.html.
5. For WoW Forever, also create a Battle.net API client at https://develop.battle.net/access/ and add `BLIZZARD_CLIENT_ID` and `BLIZZARD_CLIENT_SECRET` as Vercel environment variables.
6. Redeploy the project.
6. Open the deployed URL. The app is static HTML plus a Vercel serverless function at `/api/market`.

You can also deploy to another platform that supports Node serverless functions, but `/api/market` is written in Vercel's function format.

## WoW Forever (Classic+)

The starter includes an experimental server-side connector for the WoW Forever auction-house routes. OCE uses Blizzard's US API host. Forever has rulesets instead of realm slugs (PvP=1, Normal=2, Roleplay=3, Roleplay PvP=15) and auction-house IDs are selected separately. The API routes were reverse-engineered by the community and may change; verify the chosen house IDs against Blizzard's ruleset auction index before relying on results. Blizzard's current API coverage and response shape may be incomplete. The connector currently retrieves a selected house snapshot and calculates a lowest observed unit price for the item ID.

## Live market data

The app uses the Undermine Exchange API for Retail. Its documented API supports `us`, `eu`, `kr`, and `tw`. OCE players use the US game region. Commodity data is region-wide; non-commodity items require a realm slug.

For item lookup, enter a numeric item ID. The current version does not include an item-name search catalogue, automatic item icons, price charts, or scheduled price history ingestion.

## Important coverage notes

- The Retail connector uses Undermine Exchange.
- WoW Forever has a separate experimental Blizzard API connector; it is not the same as Retail and does not use realm slugs.
- Classic Era and other Classic versions are not wired to live pricing in this starter. They remain selectable in settings, but do not mistake demo/sample content for live data.
- The TSM helper generates a structured item-ID planning list. It does not connect to a TSM account or create a native import string.
- Farming guides are starter entries. Add verified routes and current yields as you research them.
- Browser-saved watchlists and farming logs are local to the device/browser. They are not synced between devices and there is no login system yet.

## Security

Never put the Undermine Exchange API key in `index.html` or browser JavaScript. Set it only as a server environment variable named `UNDERMINE_API_KEY`.

## Attribution

Goblin Gold is an independent fan-made project and is not affiliated with or endorsed by Blizzard Entertainment, World of Warcraft, TradeSkillMaster, or Undermine Exchange.
