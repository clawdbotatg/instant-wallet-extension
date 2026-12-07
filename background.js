// Instant Wallet extension, the background. It holds no keys. It routes: a site's request → the Instant Wallet
// window, the answer → back to the site. Chrome stops this worker when idle, so nothing lives in memory: where an answer
// goes rides in the request id (rid = tab:frame:id), the rest is chrome.storage.
//   local:   account { address, chainIds }, wallet (the Instant Wallet origin last used), sites { origin: { chainId, connected } },
//            calls { hash: chainId }
//   session: see "the wallet window" below

// local.instantwallet.io: your own copy (instant-wallet run-local.sh). The one that last said ready gets the requests.
// No preview host (audit 11-13): a *.vercel.app name can be freed and taken by anyone, and whoever serves it would
// answer every request.
const WALLETS = ["https://instantwallet.io", "https://local.instantwallet.io"];

// the page check (WebCat, below): webcat.js is built from the wallet's code, see its first line
if (typeof importScripts === "function" && !self.iwWebcat) importScripts("webcat.js");

// the toolbar button opens the same window, with the whole wallet in it
chrome.action.onClicked.addListener(() => inLine(() => showWallet()));

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  const fromWallet = WALLETS.includes(sender.origin);
  (fromWallet ? fromWalletPage(m, sender) : fromSite(m, sender)).then(reply, e => reply({ error: { code: -32603, message: String(e?.message || e) } }));
  return true;
});

// ------------------------------------------------------------------ sites

async function fromSite(m, sender) {
  if (m.type === "open" && sender.origin === location.origin) return inLine(() => showWallet()); // the options page's button
  if (!sender.tab || m.type === "ready" || m.type === "res") return { error: { code: 4100, message: "Not allowed" } };
  if (m.type === "rpc") return rpc(m.chainId, m.method, m.params);
  if (m.type === "page-check") return { page: (await pageCheck(sender)) ?? null }; // a site connects: is the page its signed release?
  if (m.type === "ask") {
    // connect (no wallet known yet) or a key request: to the Instant Wallet window, answered later
    const origin = sender.origin;
    const entry = {
      rid: `${sender.tab.id}:${sender.frameId ?? 0}:${m.id}`,
      origin,
      icon: sender.tab.favIconUrl,
      method: m.method,
      params: m.params,
      chainId: m.chainId,
    };
    // is this page its signed release (WebCat)? The wallet's card says so. Never holds a request more than 6 seconds
    const page = await Promise.race([pageCheck(sender).catch(() => undefined), new Promise(ok => setTimeout(ok, 6000))]);
    if (page) entry.page = page;
    await forward(entry);
    return { queued: true };
  }
  return { error: { code: 4200, message: "Unknown" } };
}

async function rpc(chainId, method, params) {
  const { wallet = WALLETS[0] } = await chrome.storage.local.get("wallet");
  const res = await fetch(`${wallet}/api/rpc/${Number(chainId)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: params ?? [] }),
  });
  const j = await res.json().catch(() => ({ error: { code: -32603, message: `RPC ${res.status}` } }));
  return j.error ? { error: j.error.code ? j.error : { code: -32603, message: String(j.error) } } : { result: j.result };
}

// ------------------------------------------------------------------ WebCat: is this page its signed release?

// A site on WebCat's list publishes a signed list of its files' hashes. When such a site first uses the wallet, its
// page's files are read a second time by site.js and hashed, and webcat.js holds them against the signed list.
// The toolbar button gets a ✓ or a !, and the wallet's card for the site's next request says the same.
// Only for a site on the list (kept 6 hours, from webcat.freedom.press, which learns no site's name); any other
// page costs nothing and nothing is asked. What this can't catch: see the first lines of the wallet's lib/webcat-ext.ts.
//   session: page:<tab>:<frame> { url, at, page }   local: webcatList
const CHECK_TTL = 60_000;
const checking = new Map();

function pageCheck(sender) {
  const tabId = sender.tab.id, frameId = sender.frameId ?? 0, url = sender.url;
  const key = `page:${tabId}:${frameId}`;
  const now = checking.get(key);
  if (now?.url === url) return now.p;
  const p = (async () => {
    const { [key]: had } = await chrome.storage.session.get(key);
    if (had && had.url === url && Date.now() - had.at < CHECK_TTL) return had.page ?? undefined;
    const { webcatList } = await chrome.storage.local.get("webcatList");
    if (webcatList && !iwWebcat.kept.has("iws.webcat")) iwWebcat.kept.set("iws.webcat", webcatList);
    const page = await iwWebcat.pageCheck(sender.origin, m => chrome.tabs.sendMessage(tabId, m, { frameId })).catch(() => undefined);
    const list = iwWebcat.kept.get("iws.webcat");
    if (list && list !== webcatList) await chrome.storage.local.set({ webcatList: list });
    await chrome.storage.session.set({ [key]: { url, at: Date.now(), page: page ?? null } });
    if (frameId === 0) badge(tabId, page);
    return page;
  })();
  checking.set(key, { url, p });
  p.finally(() => checking.get(key)?.p === p && checking.delete(key));
  return p;
}

/** The toolbar button, for this tab (Chrome clears it when the tab goes elsewhere). */
function badge(tabId, page) {
  const bad = page && page.state !== "match";
  const v = page?.version ? ` ${String(page.version).split("+")[0]}` : "";
  const title = !page ? "Instant Wallet" : page.state === "match" ? `WebCat: this page matches signed release${v}` : page.state === "differs" ? `WebCat: this page does not match its signed release (${page.bad[0]})` : "WebCat: this site's signed release does not verify";
  chrome.action.setBadgeText({ tabId, text: !page ? "" : bad ? "!" : "✓" }).catch(() => {});
  chrome.action.setBadgeBackgroundColor({ tabId, color: bad ? "#c62828" : "#2e7d32" }).catch(() => {});
  chrome.action.setTitle({ tabId, title }).catch(() => {});
}

// ------------------------------------------------------------------ the wallet window

// A site's request opens Instant Wallet in a small window. It closes once every request in it is
// answered (unless you opened it with the toolbar button); closing it yourself rejects what's left.
//   session: popup { windowId, tabId, byUser }, queue (requests waiting for it to say ready), sent (rids it has, unanswered)

async function fromWalletPage(m, sender) {
  if (m.type === "ready") {
    const address = String(m.address);
    if (!/^0x[0-9a-fA-F]{40}$/.test(address)) return { error: { code: -32602, message: "not an address" } };
    const chainIds = (Array.isArray(m.chainIds) ? m.chainIds : []).map(Number).filter(n => Number.isSafeInteger(n) && n > 0).slice(0, 50);
    await chrome.storage.local.set({ account: { address, chainIds }, wallet: sender.origin });
    const { popup } = await chrome.storage.session.get("popup");
    if (popup && sender.tab?.id === popup.tabId) await inLine(() => flush(sender.tab));
    return {};
  }
  if (m.type === "res") {
    await answerSite(m.rid, m.error ? { error: m.error } : { result: m.result });
    await inLine(async () => {
      const { sent = [] } = await chrome.storage.session.get("sent");
      const left = sent.filter(r => r !== m.rid);
      await chrome.storage.session.set({ sent: left });
      if (!left.length) await closePopupIfIdle();
    });
    return {};
  }
  return {};
}

async function answerSite(rid, answer) {
  const [tabId, frameId, id] = String(rid).split(":");
  await chrome.tabs.sendMessage(Number(tabId), { type: "res", id: Number(id), ...answer }, { frameId: Number(frameId) }).catch(() => {});
}

/** Hand one request to the wallet window, or queue it and open the window. One at a time, so two requests at
 * once share one window. */
let line = Promise.resolve();
const inLine = f => (line = line.then(f, f));
const forward = entry => inLine(() => forwardNow(entry));

async function forwardNow(entry) {
  const tab = await popupTab();
  if (tab && (await isReady(tab))) return deliver(entry, tab);
  const { queue = [] } = await chrome.storage.session.get("queue");
  await chrome.storage.session.set({ queue: [...queue, entry] });
  if (tab) await chrome.windows.update(tab.windowId, { focused: true }).catch(() => {});
  else await openPopup();
}

/** The window came up: hand it the queue. */
async function flush(tab) {
  const { queue = [] } = await chrome.storage.session.get("queue");
  await chrome.storage.session.set({ queue: [] });
  for (const entry of queue) await deliver(entry, tab);
  await closePopupIfIdle();
}

async function deliver(entry, tab) {
  if (entry.method === "eth_requestAccounts") {
    // connecting needs only the address, which the window just gave us
    const { account, sites = {} } = await chrome.storage.local.get(["account", "sites"]);
    await chrome.storage.local.set({ sites: { ...sites, [entry.origin]: { ...sites[entry.origin], connected: true } } });
    return answerSite(entry.rid, { result: [account.address] });
  }
  const { sent = [] } = await chrome.storage.session.get("sent");
  await chrome.storage.session.set({ sent: [...sent, entry.rid] });
  await chrome.tabs.sendMessage(tab.id, { type: "req", req: entry }).catch(() => {});
  await chrome.windows.update(tab.windowId, { focused: true }).catch(() => {});
}

async function popupTab() {
  const { popup } = await chrome.storage.session.get("popup");
  return popup ? chrome.tabs.get(popup.tabId).catch(() => null) : null;
}

async function isReady(tab) {
  let r = await chrome.tabs.sendMessage(tab.id, { type: "ping" }).catch(() => null);
  if (!r) {
    // open from before the extension was updated: add wallet.js now, give the page a moment to answer
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["wallet.js"] }).catch(() => {});
    await new Promise(ok => setTimeout(ok, 300));
    r = await chrome.tabs.sendMessage(tab.id, { type: "ping" }).catch(() => null);
  }
  return !!r?.ready;
}

async function openPopup(byUser = false) {
  const { wallet = WALLETS[0], account } = await chrome.storage.local.get(["wallet", "account"]);
  const at = await chrome.windows.getLastFocused().catch(() => null);
  // tall as fits under the browser's toolbar, 760..920
  const width = 420, height = at?.height ? Math.max(760, Math.min(920, at.height - 88)) : 920;
  const pos = at?.left != null ? { left: Math.max(0, at.left + at.width - width - 16), top: at.top + 72 } : {};
  // ?ext=1: signed out, the page asks for the passkey at once, not the welcome page (11-30). Only when this
  // extension has seen a wallet before: a first-time user gets the welcome page and its Create wallet button,
  // not a passkey picker with nothing in it.
  const make = p => chrome.windows.create({ url: `${wallet}/${account ? "?ext=1" : ""}`, type: "popup", width, height, focused: true, ...p });
  const w = await make(pos).catch(() => make({})); // Chrome refuses a spot mostly off screen
  await chrome.storage.session.set({ popup: { windowId: w.id, tabId: w.tabs[0].id, byUser } });
}

async function closePopupIfIdle() {
  const { popup, sent = [], queue = [] } = await chrome.storage.session.get(["popup", "sent", "queue"]);
  if (!popup || popup.byUser || sent.length || queue.length) return;
  await chrome.storage.session.remove("popup");
  await chrome.windows.remove(popup.windowId).catch(() => {});
}

// closed by hand: whatever the sites still wait for is rejected
chrome.windows.onRemoved.addListener(id => inLine(async () => {
  const { popup, sent = [], queue = [] } = await chrome.storage.session.get(["popup", "sent", "queue"]);
  if (popup?.windowId !== id) return;
  await chrome.storage.session.set({ popup: null, sent: [], queue: [] });
  for (const rid of [...sent, ...queue.map(e => e.rid)]) await answerSite(rid, { error: { code: 4001, message: "User rejected" } });
}));

/** The toolbar button: the window, opened by you, so it stays until you close it. */
async function showWallet() {
  const tab = await popupTab();
  if (tab) return chrome.windows.update(tab.windowId, { focused: true }).catch(() => {});
  await openPopup(true);
}
