// Approximate DEMO-ONLY suggested prices for 122 curated catalogue models.
// Each amount is MILLIONS of TOMAN, NOT a verified shop quote or sellable offer.
// Sources: informal Iranian market spot checks (November 2026); no live price sync.
// Never enable live checkout from these placeholders without human approval.
const demoPriceMillionRows = `
# consoles
sony-playstation-5-slim-disc-edition 197
sony-playstation-5-slim-digital-edition 185
sony-playstation-5-pro 305
sony-playstation-4-slim 84
sony-playstation-4-pro 104
microsoft-xbox-series-x-1tb 210
microsoft-xbox-series-s-512gb 94
microsoft-xbox-series-s-1tb 118
nintendo-nintendo-switch-2 155
nintendo-nintendo-switch-oled 105
nintendo-nintendo-switch-lite 72
valve-steam-deck-oled-512gb 180
# monitors
asus-rog-swift-pg32ucdm 295
asus-rog-swift-pg27aqdm 225
asus-tuf-gaming-vg27aq3a 46
asus-tuf-gaming-vg249q3a 32
samsung-odyssey-g5-g50d 62
samsung-odyssey-oled-g8-g80sd 270
lg-ultragear-27gs95qe-b 205
lg-ultragear-27gr75q-b 57
msi-g274qpf-e2 48
gigabyte-m27q 58
aoc-24g2sp 31
benq-zowie-xl2546k 125
# computers
asus-rog-strix-g16-laptop 415
asus-tuf-gaming-a15-laptop 260
lenovo-legion-5-gaming-laptop 345
lenovo-loq-15-gaming-laptop 225
msi-katana-15-laptop 285
acer-nitro-v-15-laptop 198
hp-victus-15-laptop 210
nvidia-geforce-rtx-5090-graphics-card 1150
nvidia-geforce-rtx-5080-graphics-card 620
nvidia-geforce-rtx-5070-ti-graphics-card 385
nvidia-geforce-rtx-5070-graphics-card 280
nvidia-geforce-rtx-5060-graphics-card 165
nvidia-geforce-rtx-4060-graphics-card 130
amd-radeon-rx-9070-xt-graphics-card 315
amd-radeon-rx-7800-xt-graphics-card 255
amd-ryzen-7-9800x3d-processor 99
amd-ryzen-7-7800x3d-processor 70
amd-ryzen-5-7600-processor 40
intel-core-i5-14400f-processor 36
intel-core-i7-14700k-processor 84
corsair-vengeance-ddr5-32gb-6000mhz-kit 50
kingston-fury-beast-ddr5-32gb-6000mhz-kit 45
samsung-990-pro-2tb-ssd 55
western-digital-wd-black-sn850x-2tb-ssd 52
corsair-rm850e-power-supply 41
deepcool-ak620-cpu-air-cooler 13
cooler-master-mwe-gold-850-v2-power-supply 34
# peripherals
sony-dualsense-wireless-controller 16
sony-dualsense-edge-wireless-controller 53
sony-pulse-elite-wireless-headset 40
sony-pulse-3d-wireless-headset 25
microsoft-xbox-wireless-controller 17
microsoft-xbox-elite-wireless-controller-series-2 39
nintendo-nintendo-switch-2-pro-controller 31
8bitdo-ultimate-bluetooth-controller 17
logitech-g-pro-x-superlight-2-mouse 31
logitech-g502-x-mouse 18
razer-deathadder-v3-pro-mouse 34
razer-viper-v3-pro-mouse 40
steelseries-aerox-3-wireless-mouse 21
logitech-g915-tkl-keyboard 49
razer-blackwidow-v4-keyboard 46
keychron-k8-pro-keyboard 25
corsair-k70-rgb-pro-keyboard 31
steelseries-apex-pro-tkl-keyboard 55
logitech-g-pro-x-2-lightspeed-headset 48
hyperx-cloud-iii-headset 23
steelseries-arctis-nova-7-headset 37
razer-blackshark-v2-pro-headset 43
corsair-hs80-rgb-wireless-headset 31
hyperx-quadcast-s-microphone 29
elgato-wave-3-microphone 33
elgato-stream-deck-mk2 42
logitech-c920-hd-pro-webcam 16
elgato-facecam-webcam 35
steelseries-qck-heavy-mousepad 4
thrustmaster-t300-rs-gt-racing-wheel 182
logitech-g29-driving-force-racing-wheel 99
moza-r5-racing-bundle 225
# games
nintendo-mario-kart-world-nintendo-switch-2 12
nintendo-mario-kart-8-deluxe-nintendo-switch 8
nintendo-the-legend-of-zelda-tears-of-the-kingdom-nintendo-switch 11
nintendo-the-legend-of-zelda-breath-of-the-wild-nintendo-switch 8
nintendo-super-mario-odyssey-nintendo-switch 8
nintendo-animal-crossing-new-horizons-nintendo-switch 8
nintendo-splatoon-3-nintendo-switch 8
sony-astro-bot-playstation-5 9
sony-gran-turismo-7-playstation-5 7
sony-ratchet-and-clank-rift-apart-playstation-5 7
sony-marvel-spider-man-2-playstation-5 9
sony-sackboy-a-big-adventure-playstation-5 6
mojang-minecraft-nintendo-switch 7
sega-sonic-x-shadow-generations-playstation-5 8
ea-ea-sports-fc-26-playstation-5 10
ea-ea-sports-fc-25-playstation-4 7
2k-nba-2k26-playstation-5 10
microsoft-forza-horizon-5-xbox-series-x 8
microsoft-microsoft-flight-simulator-2024-xbox-series-x 9
# digital
sony-playstation-plus-essential-1-month 3
sony-playstation-plus-extra-1-month 5
sony-playstation-plus-premium-1-month 7
microsoft-xbox-game-pass-ultimate-1-month 6
valve-steam-wallet-gift-card-usd-20 5
sony-playstation-store-gift-card-usd-25 6
microsoft-xbox-gift-card-usd-25 6
nintendo-nintendo-eshop-gift-card-usd-20 5
faceit-faceit-premium-1-month 4
# furniture
secretlab-titan-evo-gaming-chair 195
razer-iskur-gaming-chair 115
cougar-armor-one-gaming-chair 58
dxracer-formula-gaming-chair 75
andaseat-kaiser-3-gaming-chair 125
ikea-utespelare-gaming-desk 69
secretlab-magnus-pro-gaming-desk 245
# vr
sony-playstation-vr2 135
meta-quest-3 160
meta-quest-3s 112
htc-vive-xr-elite 250
`

export const DEMO_CATALOG_PRICES_TOMAN = new Map()
for (const line of demoPriceMillionRows.trim().split('\n')) {
  const value = line.trim()
  if (!value || value.startsWith('#')) continue
  const [slug, millions, ...extra] = value.split(/\s+/)
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
      !/^[1-9][0-9]*$/.test(millions || '') || extra.length) {
    throw new Error('Invalid demo price rule')
  }
  if (DEMO_CATALOG_PRICES_TOMAN.has(slug)) throw new Error('Duplicate demo price rule')
  DEMO_CATALOG_PRICES_TOMAN.set(slug, String(BigInt(millions) * 1000000n))
}

/** Stable pseudo-random-looking 2/3 without introducing nondeterminism on each run. */
export function demoStockForSku(sku) {
  if (typeof sku !== 'string' || !sku.startsWith('DZ-CAT-')) return null
  let hash = 2166136261
  for (let i = 0; i < sku.length; i++) {
    hash = Math.imul(hash ^ sku.charCodeAt(i), 16777619)
  }
  return 2 + (hash >>> 0) % 2
}
