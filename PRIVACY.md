# Privacy: what Bezel does, and what you can switch off on the TV

## Bezel itself

- Collects nothing. No analytics, no ads, no account, no cookies.
- **One network request, only when you press Check for updates**: it reads
  `version.json` (and, if you install, the new files) from
  `hichamabd.github.io`. GitHub sees your public IP address and the time, like
  any website visit. Nothing else is sent.
- The TV package only allows that one site (`<access>` in `tizen/config.xml`), so
  even a bug could not send data elsewhere.
- Your settings, pins, name and birth month stay on the TV. Your name and birth
  month are never in the public code.

## The TV: what you can switch off without root

Bezel's **Settings › Privacy** has this list with tick boxes. Menu names can vary
slightly by firmware.

| Do this | Where | What it stops |
|---|---|---|
| Viewing Information Services: **Off** | Settings › All Settings › General & Privacy › Terms & Privacy › Privacy Choices | ACR: the TV identifying what's on screen, on every input |
| Interest-Based Advertisements: **Off** | same menu | ads targeted from your viewing |
| Voice Recognition Services: **Off** | same menu | voice data leaving the TV (leave on only if you use voice) |
| Personalised content, recommendations: **Off** | same menu, if listed | profiling for "Top picks" |
| DNS server: **94.140.14.14** (AdGuard) | Settings › All Settings › Connection › Network › Network Status › IP Settings › DNS Setting: Enter manually | blocks Samsung's ad and viewing-data servers (see below) |
| Start with Smart Hub Home: **Off** · Autorun Last App: **On** · Autorun Samsung TV Plus: **Off** | Settings › All Settings › General & Privacy › Start Screen Option | starts on Bezel instead of the ad-filled home |
| Power On with Mobile, IP Remote: **Off** | Settings › All Settings › Connection › Expert Settings (names vary) | other devices on your network waking or controlling the TV |
| Developer Mode: **Off** after installing | Apps › 1 2 3 4 5 | a PC on your network installing apps on the TV |

Also worth knowing:

- **Keep Software Update › Auto Update on.** Security fixes matter more than the
  small chance that an update renames a menu.
- **The TV doesn't need your Samsung account for Bezel.** Signing out of it on
  the TV limits account-linked data; some store features may ask for it.

### About the DNS step

AdGuard DNS is free and needs no account. It answers the TV's "where is this
server?" questions and refuses known ad and tracking servers, including
`samsungads.com` and `samsungacr.com`; YouTube, Netflix and the app store keep
working (tested by the AeroTizen project:
https://github.com/helalaou/AeroTizen/blob/main/docs/settings.md).
The trade-off: AdGuard sees which servers the TV looks up, instead of your
internet provider. To undo: **DNS Setting › Obtain automatically**.

If you later run a network blocker (router, Pi-hole, NextDNS), these Samsung
domains are safe to block (ads and viewing data; updates and apps keep working):
`samsungads.com`, `samsungadhub.com`, `tvx.adgrx.com`, `samsungrm.net`,
`samsungacr.com`, `acr0.samsungcloudsolution.com`, `gpm.samsungqbe.com`.

## What still can't be switched off without root

- **Viewing data sent after opting out.** Independent testing found Samsung TVs
  keep sending some viewing-related traffic after ACR is off. The DNS step blocks
  the known servers; only root can stop the service itself.
- **Voice and wake-word services.** Settings switch the features off; the
  services behind them keep running.
- **System apps and background services.** Most can be hidden, few removed.

## Rooting, later

Public ways to root some Tizen TVs up to version 9 exist in late 2026, for
example a security advisory covering Tizen through 9.0
(https://bishopfox.com/blog/samsung-tizen-os-version-through-9-0) and the
AeroTizen project's root helper, tested on a 2024 Frame on Tizen 9
(https://github.com/helalaou/AeroTizen/blob/main/docs/root-cli.md). They are
young, tested on few models, can void the warranty, and Samsung closes such holes
in firmware updates (staying on old firmware to keep root is itself a security
risk).

Bezel is ready for it: everything that touches the TV goes through
`js/caps.js`, whose empty **RootBackend** is where root-only features would go
(Home button straight to Bezel, stopping telemetry services, installing updates
without the PC). Recommendation: wait until a well-tested tool supports your exact
model and firmware.
