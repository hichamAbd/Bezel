# Privacy on your Samsung TV — what Bezel can and can't do

Samsung's Tizen TVs collect viewing data by default. Bezel itself collects
**nothing** — but it can only *guide* you through the TV's own switches, because
without rooting, an app can't flip system settings for you. Here's the full
picture, honestly.

## Bezel's own behaviour

- No analytics, no ads, no account, no cookies.
- No outside servers. The one network call is the **update check you press**,
  which looks at this GitHub repo and nothing else.
- Everything you set stays on the TV.

## What you can turn off **without root** (Bezel walks you through these)

In Bezel: **Settings › Privacy** has this as a checklist with the exact menu
paths and a button that jumps to the TV's settings. On the TV the menu is:
**Settings › General & Privacy › Terms & Privacy › Privacy Choices**.

| Turn OFF | What it stops |
|---|---|
| **Viewing Information Services (ACR)** | The TV identifying everything you watch, on every input |
| **Interest-Based Advertising** | Ads targeted from your viewing history |
| **Voice Recognition Services** | Voice data leaving the TV |
| **Do Not Sell / Share** (turn ON) | Sale/sharing of your personal info (region-dependent) |
| **Smart Hub promotions / recommendations** | Ad tiles on Samsung's home |

Doing these meaningfully cuts what the TV collects, and it's all reversible.

## What **cannot** be disabled without rooting

These run below the app layer, so no setting — and no app — can stop them on
retail firmware. They need a root exploit:

- **ACR traffic that continues after you opt out.** Independent testing has found
  Samsung TVs still send viewing-related data after ACR is switched off. Only
  blocking it at the network or stopping the service (root) fully stops it.
- **The Bixby wake-word microphone.** The "always listening" path can't be
  guaranteed off from settings alone.
- **HDMI content monitoring.** Recognition of what's on your HDMI inputs.
- **Pre-installed Samsung apps** (Promotion, Bixby banner, etc.) — settings can
  hide them, but not remove them.

Bezel lists these in **Settings › Privacy** with a 🔒 **ROOT** tag so you always
know what's still running.

## Two ways to go further (optional, for later)

### 1. Network blocking (no root, needs a little setup)
If you later run a **Pi-hole / AdGuard Home**, or a router that can block
domains, a blocklist of Samsung's telemetry hosts stops a lot of the "after
opt-out" traffic for the whole house. Say the word and I'll add a ready-made
list to this repo. (You said you don't run one today — so this is parked.)

### 2. Rooting (the full switch-off)
Rooting your TV is what lets you *actually* kill ACR, the Bixby wake-word and
HDMI monitoring — people report the TV also gets noticeably faster afterwards.
It carries real risk (a bad step can brick the TV) and voids warranty, so it's a
deliberate, separate project.

**Bezel is already built for this.** Everything privileged goes through
`js/capabilities.js`, which has an empty **root backend** waiting. When/if you
root, we fill that in and Bezel gains:
- a real one-press "disable all telemetry",
- a cleaner Home-button takeover,
- removing (not just hiding) the bloat apps.

No rewrite — just that one file.
