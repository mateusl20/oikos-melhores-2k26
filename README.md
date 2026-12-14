# OIKOS Melhores 2k26

Mobile-only voting page ("Melhores do Ano OIKOS 2k26"). Plain HTML/CSS/JS front end, one Cloudflare Worker (API)
with a D1 database, and a second Worker that only serves the static files.

- `index.html`, `app.js`, `api.js`, `style.css`, `img/`: the voting page.
- `results.html`: the PIN-protected results page (served at `/results`).
- `config.js`: `API_URL` (the API Worker). Empty means an in-memory mock, no backend needed.
- `worker/`: the API Worker (`src/`), D1 `schema.sql`, and `seed.sql` with the questions and photos.

## Try it locally (no backend)

Set `API_URL` to `''` in `config.js` and serve the folder, e.g. `python3 -m http.server`. The mock PIN is in `api.js`.

## Put it up again

The Cloudflare resources were deleted after the vote, so a fresh deploy starts from zero. Use `npx wrangler`
logged in to the account that should host it (`npx wrangler whoami`).

1. **Database.** From `worker/`:
   ```
   npx wrangler d1 create oikos-poll
   ```
   Copy the printed `database_id` into `worker/wrangler.toml` (the old id no longer exists). Then create the
   tables and load the questions and photos:
   ```
   npx wrangler d1 execute oikos-poll --remote --yes --file=schema.sql
   npx wrangler d1 execute oikos-poll --remote --yes --file=seed.sql
   ```
2. **PIN and API Worker.** From `worker/`:
   ```
   npx wrangler secret put PIN
   npx wrangler deploy
   ```
   Note the printed `https://oikos-poll.<account>.workers.dev/` URL and put it in `API_URL` in `config.js`.
3. **Site.** Never deploy the site from `worker/`: that would publish the API code as a second Worker. Copy the
   static files into a clean folder and deploy from there:
   ```
   mkdir /tmp/oikos-dist
   cp -R index.html results.html app.js api.js config.js style.css img /tmp/oikos-dist/
   cat > /tmp/oikos-dist/wrangler.jsonc <<'EOF'
   {
     "name": "oikos2k26",
     "compatibility_date": "2026-12-08",
     "assets": { "directory": "." }
   }
   EOF
   cd /tmp/oikos-dist && npx wrangler deploy
   ```
   The site is then at `https://oikos2k26.<account>.workers.dev/`. Generate the QR code from that URL.
4. **Check.** Open the site, vote once, open `/results` with the PIN, then wipe the test vote:
   ```
   cd worker && npx wrangler d1 execute oikos-poll --remote --yes --command "DELETE FROM votes"
   ```

## Notes

- A text question switches to multiple choice once it has 30 answers (`threshold` in `schema.sql`).
- To change questions or photos, edit `worker/seed.sql` (photos: `img/01..21.jpg`) and re-run it; votes are kept.
- Tests: `node tests/logic.test.mjs`.
