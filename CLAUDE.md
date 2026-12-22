# instant-wallet-extension

Overview: `README.md`. The website side: clawdbotatg/instant-wallet, `web/lib/extension.ts`.

- **Bump `version` in `manifest.json` on every change**, in the same commit. Austin reloads the unpacked extension and
  checks the version in `chrome://extensions`; tell him the new number.
- Austin loads it unpacked from this folder (`~/clawd/clawd-harness/projects/instant-wallet-extension`), so a push
  needs only a reload, no store release.
- Check JS with `node --check`. No build step, no tests.

## What to show first (Austin, 11-30)

Any picture or blurb of Instant Wallet (store screenshots, share cards, a README top) leads with the wallet itself and
these points: fast (a wallet in seconds), clean, no seed phrase, social recovery, built on Safe smart accounts (never "backed by Safe": Mozilla, 12-11). The model is the share
card, `web/public/og4.png` in clawdbotatg/instant-wallet. Never lead with another site's page.
