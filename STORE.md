# Stores: to do

Packages: `./build.sh` → `dist/chrome.zip`, `dist/firefox.zip`. Bump `version` in `manifest.json` for each upload.

## Chrome Web Store

Draft saved 10-28. Item ID `pbdhealfpnimcjjipgfhdplmecogkhdg`, publisher austin.griffith@ethereum.org (non-trader).
The dashboard can't be driven by an extension (Chrome blocks it); a headless clone of the Chrome profile over CDP works.
Google asks that account to sign in again every so often ("Verify it's you"): Austin has to do that by hand.

**Live since 11-16 (0.1.13):** https://chromewebstore.google.com/detail/instant-wallet/pbdhealfpnimcjjipgfhdplmecogkhdg
Submitted 11-14, so review took about 2 days. To check without the dashboard: open that link; the page shows the
version and date. 0.1.14 is not uploaded yet. Publisher name "Instant Wallet", contact email verified, non-trader.

- The dashboard has to be clicked by hand (Austin). Every page has its own Save draft; leaving a page without it loses the edits.
- Listing: description, promo tile, category Tools. Screenshots, in this order (on the v0.1.13 GitHub release; CLAUDE.md
  "What to show first"): `1-wallet.png`, `2-no-seed-phrase.png`, `3-safe.png`, `4-social-recovery.png`. Austin
  swapped them in and submitted them with the new description 11-30; the live listing shows the old ones until that
  passes. The listing is locked while in review: ⋮ → Cancel review, edit, Save draft, Submit again.
- Description (written 11-30, CLAUDE.md "What to show first"; submitted 11-30):

```
Instant Wallet: an Ethereum wallet in seconds that will last forever.

- No seed phrase. Face ID or your fingerprint signs.
- Social recovery. Lose your signers and you can get the wallet back. You get at least 7 days to cancel a recovery.
- Built on Safe smart accounts. Your wallet has the same address on 14 networks. Add signers and pick how many must sign.
- Fast and clean. Every transaction is shown in plain words before you sign.
- Open source. You can run it all on your own computer.

This extension puts it on every site. Instant Wallet shows up in a site's "connect wallet" list. When the site asks you to sign or send, Instant Wallet opens in a small window. You approve with Face ID or your wedgie (a DIY hardware wallet), and the answer goes back to the site.

- No keys in the extension.
- Works alongside your other wallets.

Get a wallet: https://instantwallet.io
Source: https://github.com/clawdbotatg/instant-wallet-extension
```

- Official URL is empty: it needs instantwallet.io verified in Google Search Console (optional).
- For an update: bump the version, `./build.sh`, Package → Upload new package, Submit.

- [ ] **Google warning 12-21 ("Purple Potassium"): remove the `tabs` permission within 30 days (by about 01-20) or the
  listing is removed.** Done in 0.1.19. Submitted 12-26: Austin dragged `chrome.zip` in (Select file did nothing), an
  OpenAI agent (Skydive) did the Privacy text and the description and reported "in review". Not seen by Claude: the
  dashboard is closed to it. The status stays "Warned" until Google approves. Done when the store page shows 0.1.19.

### Privacy tab

- **Single purpose:** Connect your Instant Wallet (instantwallet.io) to websites, so you can use it on any site that asks for a wallet.
- **storage:** Keeps your wallet address, the sites you connected, and your settings, on your computer.
- **tabs:** gone since 0.1.19, Google asked (12-21). Don't add it back: `tab.url`, `title` and `favIconUrl` need it, the rest of `chrome.tabs` doesn't.
- **scripting:** Adds the wallet bridge to an Instant Wallet tab that was already open when the extension was installed or updated. Only on instantwallet.io.
- **Host permission (all sites, content scripts):** A wallet has to be there before a site looks for one. The script adds "Instant Wallet" to the site's wallet list (EIP-6963) and passes the site's wallet requests on. The only thing it reads from the page is the address of the site's icon, to show it in the wallet window.
- **Remote code:** No. All code is in the package. The wallet itself is a normal web page (instantwallet.io) in its own window.
- **Data use:** Nothing collected. Tick none. Certify all three (not sold, not used for anything else, not for credit).

## Firefox (addons.mozilla.org)

**Live again, seen 12-21 (0.1.17).** Mozilla disabled it 12-11 as "deceptive or misleading", with no details. Appeal
filed 12-16 (decision `01a267b7-69e0-77f0-b9e3-808f122735fe`). To check without a login:
`https://addons.mozilla.org/api/v5/addons/addon/instant-wallet/` says `status: public`.
- [x] The appeal promised to reword "Backed by Safe". Done 12-26: the listing's summary and description say "Built on
  Safe smart accounts" (live, seen in the public API), and 0.1.19 is uploaded, awaiting review. Chrome's description
  was changed in the same day's submit.

Submitted 12-11 (0.1.17). Mozilla says up to 24 hours, longer if picked for manual review; an
email comes when it is published. Listing: https://addons.mozilla.org/firefox/addon/instant-wallet/ (live once passed).
Dashboard: https://addons.mozilla.org/developers/addon/instant-wallet/versions

- Account: austin.griffith@ethereum.org, developer name "Instant Wallet". Mozilla requires two-step authentication to
  submit; Austin has the authenticator.
- Build (`dist/firefox.zip`): a background script instead of a service worker, id `extension@instantwallet.io`,
  Firefox 140+, desktop only (Firefox for Android has no popup windows, so it is left unticked). Validation: 0 errors,
  1 warning (the Android minimum version, which does not apply).
- Listing: the Chrome description, with "Face ID or your fingerprint" in place of the wedgie (Firefox has no USB
  serial). Same four screenshots in the same order, icon `icons/128.png`. Category: none fits. Licence: MIT. Support
  site: the GitHub issues page. No privacy policy. Source code: answered No (nothing is minified or built).
- Notes to Reviewer say: no build step, no account needed, how to test, why the content scripts run on all sites.
- For an update: bump the version, `./build.sh`, Upload a New Version on the dashboard.
- [x] Tested in Firefox by Austin 12-12 (0.1.17, loaded from `dist/firefox`): passkey sign-in in the wallet window,
  connect on a site, and signing all work.
