# Lobby server

A small relay that carries lobbies, voice and movement, so that players never see each other's addresses. It runs on Cloudflare's free plan.

This copy of the game already has its server: every push to `main` redeploys it through `wrangler.jsonc` in the top folder. The steps below are for anyone running their own copy.

## Turn it on

1. Make a free account at [cloudflare.com](https://dash.cloudflare.com/sign-up).
2. Press the button and follow the steps. Keep the suggested names.

   [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/tridneu/Limimal-hour/tree/main/server)

3. When it finishes, Cloudflare shows an address like `https://liminal-hour.your-name.workers.dev`. Open it: it should say `"ok":1`.
4. In this repository, open `src/config.js`, press the pencil, put that address between the quotes, and commit:

   ```js
   export const SERVER='https://liminal-hour.your-name.workers.dev';
   ```

5. Wait two minutes and reload the game. The computer in the break room now offers lobbies.

If the game ever moves to another address, change `ORIGINS` in `wrangler.jsonc` to match. The server ignores every other website.

## What the free plan covers

Usage resets daily. By the published limits it is enough for very roughly 25 hours of lobbies being open, or 40 hours of player time, a day. Past that, lobbies stop until the next day and nothing is charged.

## Owner code

`owner.js` holds the fingerprint of the owner code, never the code. The code works on two devices and is then used up. To replace it, or to cut off every device that used it, choose a new random code of 16 to 40 capital letters and digits and put its fingerprint there: the first 22 characters of the base64url SHA-256 of `owner:` followed by the code.

## Run it on your own machine

`npm install`, then `npm run dev`, then open the game on localhost with `?server=http://localhost:8787`.
