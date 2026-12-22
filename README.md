# Instant Wallet browser extension

[Instant Wallet](https://instantwallet.io) is an Ethereum wallet in seconds that will last forever: no seed phrase,
social recovery, built on Safe smart accounts. This extension puts it on any site. It holds no keys. A site asks, Instant Wallet pops
up in a small window, you approve there (Face ID, the wedgie), the answer goes back to the site.

Chrome Web Store: https://chromewebstore.google.com/detail/instant-wallet/pbdhealfpnimcjjipgfhdplmecogkhdg

The website lives in [clawdbotatg/instant-wallet](https://github.com/clawdbotatg/instant-wallet); its side of this is
`web/lib/extension.ts`.

## Install from this folder

1. `chrome://extensions` → Developer mode on → **Load unpacked** → pick this folder.
2. Open instantwallet.io once with your wallet open. The extension learns your address.
3. On a site: Connect wallet → **Instant Wallet**.

## How it works

| file | runs | does |
|---|---|---|
| `inpage.js` | in the site's page | the provider. Always in the site's wallet list as "Instant Wallet" (EIP-6963). It never takes `window.ethereum` |
| `site.js` | on every site | answers what needs no key: address, network, switching, reads (through `/api/rpc`). Sends the rest on |
| `background.js` | the extension | opens Instant Wallet in a small window, hands it the request, sends the answer back. The window closes once everything in it is answered; closing it yourself rejects what's left. The toolbar button opens the same window, with the whole wallet |
| `wallet.js` | on instantwallet.io | passes requests to the page (`web/lib/extension.ts`), which shows the same card as a WalletConnect request |
| `options.*` | right-click the icon → Options | your address, connected sites |

- Connecting a site doesn't open the wallet once the address is known: clicking Connect on the site was the yes.
- Sends answer with the tx hash as soon as the relay has it.
- The site's address the wallet shows comes from Chrome, not from the site.
- Refused: `eth_sign`, `eth_signTransaction`, `eth_sendRawTransaction`.
- Wallet sites: `instantwallet.io` and `local.instantwallet.io`, your own copy (in `manifest.json` and `background.js`). No preview hosts.
  To try a local `web/`, add `http://localhost:3000/*` to both (not by default: localhost:3000 is also where most
  dapps run in dev).
