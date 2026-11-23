<script setup lang="ts">
import { getSetupPart, slotLabels, type SetupSelection, type SetupSlot } from '~/data/setup/parts';

const props = defineProps<{
  selection: SetupSelection;
  activeSlot: SetupSlot;
  accent: string;
}>();
const emit = defineEmits<{ select: [slot: SetupSlot] }>();
const { locale } = useLocale();
const label = (slot: SetupSlot) => locale.value === 'fa' ? slotLabels[slot].fa : slotLabels[slot].en;
const name = (slot: SetupSlot) => {
  const part = getSetupPart(props.selection[slot]);
  return part ? (locale.value === 'fa' ? part.faName : part.name) : label(slot);
};
const hotspots: Array<{ slot: SetupSlot; x: number; y: number }> = [
  { slot: 'monitor', x: 53, y: 34 },
  { slot: 'case', x: 80, y: 40 },
  { slot: 'desk', x: 39, y: 73 },
  { slot: 'keyboard', x: 53, y: 67 },
  { slot: 'mouse', x: 67, y: 65 },
];
</script>

<template>
  <div class="studio-scene" :style="{ '--studio-glow': accent }" :aria-label="locale === 'fa' ? 'پیش نمایش ستاپ گیمینگ' : 'Gaming setup preview'">
    <svg class="studio-scene-art w-full h-full block" viewBox="0 0 1000 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="studioWall" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0b1020"/>
          <stop offset="54%" stop-color="#202039"/>
          <stop offset="100%" stop-color="#070d1b"/>
        </linearGradient>
        <radialGradient id="studioBacklight">
          <stop offset="0%" stop-color="var(--studio-glow)" stop-opacity=".65"/>
          <stop offset="42%" stop-color="var(--studio-glow)" stop-opacity=".19"/>
          <stop offset="100%" stop-color="#070c1c" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="studioFloor" x1="0" x2="0" y1="0" y2="1">
          <stop stop-color="#22243a"/><stop offset="100%" stop-color="#080d18"/>
        </linearGradient>
        <linearGradient id="studioDesk" x1="0" x2="1">
          <stop stop-color="#252d3d"/><stop offset=".55" stop-color="#111827"/><stop offset="1" stop-color="#394253"/>
        </linearGradient>
        <linearGradient id="studioMonitor" x1="0" y1="0" x2="1" y2="1">
          <stop stop-color="#090e20"/><stop offset=".46" stop-color="#141328"/><stop offset=".78" stop-color="#3a1747"/><stop offset="1" stop-color="#091020"/>
        </linearGradient>
        <linearGradient id="studioTower" x1="0" y1="0" x2="1" y2="1">
          <stop stop-color="#334055"/><stop offset=".52" stop-color="#111827"/><stop offset="1" stop-color="#242a3d"/>
        </linearGradient>
        <linearGradient id="studioChair" x1="0" x2="1">
          <stop stop-color="#66738b"/><stop offset=".45" stop-color="#343d59"/><stop offset="1" stop-color="#192234"/>
        </linearGradient>
        <radialGradient id="studioScreenGlow">
          <stop stop-color="#c841e6" stop-opacity=".6"/>
          <stop offset="1" stop-color="#8224d6" stop-opacity="0"/>
        </radialGradient>
        <pattern id="studioGrid" width="46" height="46" patternUnits="userSpaceOnUse">
          <path d="M46 0H0V46" fill="none" stroke="#8f78bd" stroke-width=".6" stroke-opacity=".13"/>
        </pattern>
        <filter id="studioBlur"><feGaussianBlur stdDeviation="32"/></filter>
        <filter id="studioSmallBlur"><feGaussianBlur stdDeviation="7"/></filter>
        <filter id="studioDrop">
          <feDropShadow dx="0" dy="15" stdDeviation="12" flood-color="#01030c" flood-opacity=".9"/>
        </filter>
        <filter id="studioNeon">
          <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur"/>
          <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>

      <!-- Immersive dark room -->
      <path d="M0 0H1000V640H0Z" fill="url(#studioWall)"/>
      <ellipse cx="495" cy="250" rx="510" ry="340" fill="url(#studioBacklight)"/>
      <path d="M0 0H1000V433L640 497H0Z" fill="url(#studioGrid)" opacity=".65"/>
      <path d="M0 442L1000 408V640H0Z" fill="url(#studioFloor)"/>
      <path d="M0 442L1000 408" stroke="#84759f" stroke-opacity=".42" stroke-width="4"/>
      <path d="M0 480L1000 442M0 565L1000 504M148 443L64 640M500 427L520 640M862 414L1000 640" stroke="#8a779f" stroke-opacity=".13" stroke-width="2"/>
      <path d="M95 0V426M865 0V420M0 85H1000" stroke="#796d9e" stroke-opacity=".08" stroke-width="4"/>
      <g stroke="#695f8a" stroke-opacity=".18" fill="none">
        <path d="M315 63h350v236H315zM355 63v236M620 63v236M315 110h350M315 250h350"/>
        <path d="M52 135h220M85 135v130M705 90h200M905 90v198M825 90v112"/>
      </g>

      <!-- Purple ambient RGB projected on wall and floor -->
      <ellipse cx="580" cy="350" rx="380" ry="170" fill="var(--studio-glow)" opacity=".31" filter="url(#studioBlur)"/>
      <ellipse cx="500" cy="535" rx="350" ry="54" fill="var(--studio-glow)" opacity=".33" filter="url(#studioBlur)"/>
      <path d="M157 376L268 375" stroke="var(--studio-glow)" stroke-width="8" opacity=".8" filter="url(#studioNeon)"/>
      <path d="M860 398L930 388" stroke="var(--studio-glow)" stroke-width="7" opacity=".6" filter="url(#studioNeon)"/>

      <!-- Floating shelf and accessories -->
      <g filter="url(#studioDrop)">
        <path d="M144 225L329 210L329 225L144 239Z" fill="#454158"/>
        <path d="M144 228L329 214" stroke="var(--studio-glow)" stroke-width="4" filter="url(#studioNeon)"/>
        <path d="M182 177h23v48h-23z" fill="#d0b9c2"/>
        <path d="M215 197h18v27h-18z" fill="#6558b1"/>
        <path d="M245 167h13v56h-13z" fill="#c1b3aa"/>
        <path d="M267 194h16v28h-16z" fill="#8a95a8"/>
        <path d="M300 199l-11 23h23z" fill="#2f745e"/>
      </g>
      <g fill="#1a3d38" stroke="#5c957c" stroke-width="2">
        <path d="M892 324l-25-49 19 23-3-49 17 43 15-33-7 51z"/>
        <path d="M884 305l-21-59 28 38 1-44 10 50 17-39-13 60z"/>
      </g>
      <path d="M875 307h34l-7 46h-21z" fill="#3d3c4d" stroke="#918397" stroke-width="2"/>

      <!-- Desk frame and RGB edge -->
      <g filter="url(#studioDrop)">
        <path d="M227 386L766 359L866 421L284 456Z" fill="url(#studioDesk)" stroke="#657187" stroke-width="4"/>
        <path d="M284 456L866 421L866 444L285 476Z" fill="#101722" stroke="#364254" stroke-width="3"/>
        <path d="M285 469L866 435" stroke="var(--studio-glow)" stroke-width="6" opacity=".9" filter="url(#studioNeon)"/>
        <path d="M317 471l-6 141 26-1 5-144z" fill="#18202f" stroke="#3e485b" stroke-width="3"/>
        <path d="M807 448l-9 161 27-4 18-161z" fill="#19212f" stroke="#3b465a" stroke-width="3"/>
        <path d="M288 454L862 420" stroke="#8d789c" stroke-opacity=".5" stroke-width="2"/>
      </g>

      <!-- PC tower with two luminous fans -->
      <g filter="url(#studioDrop)">
        <path d="M746 187l116-13 27 28-1 231-120 8-22-33z" fill="url(#studioTower)" stroke="#73849e" stroke-width="4"/>
        <path d="M765 205l107-11v218l-107 11z" fill="#0c1324" stroke="#77869e" stroke-width="2"/>
        <path d="M778 224l79-8v177l-79 8z" fill="#15172b"/>
        <g class="studio-fan">
          <circle cx="814" cy="260" r="30" stroke="#bc6dff" stroke-width="8" fill="#211438" filter="url(#studioNeon)"/>
          <circle cx="814" cy="260" r="23" fill="#11202d" stroke="#54ddf5" stroke-opacity=".8" stroke-width="3"/>
          <path d="M812 238q22 8 5 20q-13 5-5-20zm21 24q-8 22-21 5q-5-13 21-5zm-23 21q-22-8-5-20q13-5 5 20zm-19-23q8-22 21-5q5 13-21 5z" fill="#c375ee" opacity=".9"/>
        </g>
        <g class="studio-fan studio-fan-lower">
          <circle cx="820" cy="340" r="30" stroke="#a861ff" stroke-width="8" fill="#211438" filter="url(#studioNeon)"/>
          <circle cx="820" cy="340" r="23" fill="#11202d" stroke="#54ddf5" stroke-opacity=".8" stroke-width="3"/>
          <path d="M818 318q22 8 5 20q-13 5-5-20zm21 24q-8 22-21 5q-5-13 21-5zm-23 21q-22-8-5-20q13-5 5 20zm-19-23q8-22 21-5q5 13-21 5z" fill="#b175f0" opacity=".9"/>
        </g>
        <path d="M750 191l18 20 1 224-19-27z" fill="#39455d" stroke="#7486a1" stroke-width="2"/>
        <path d="M760 214l2 200" stroke="#7e45db" stroke-width="6" filter="url(#studioNeon)"/>
        <path d="M878 212v185" stroke="#9976e2" stroke-width="3" opacity=".7"/>
      </g>

      <!-- Monitor, stand, light reflection -->
      <g filter="url(#studioDrop)">
        <path d="M399 186l258-9 5 189-268 8z" fill="#0d111d" stroke="#7b8598" stroke-width="9"/>
        <path d="M411 200l238-7v161l-245 8z" fill="url(#studioMonitor)"/>
        <ellipse cx="592" cy="260" rx="132" ry="105" fill="url(#studioScreenGlow)" opacity=".85"/>
        <path d="M410 207l236-7v54l-235 44z" fill="#bed2ed" opacity=".035"/>
        <path d="M408 354l245-8" stroke="var(--studio-glow)" stroke-width="3" opacity=".65"/>
        <path d="M521 372l25-1v38l-25 1z" fill="#253246" stroke="#77859e" stroke-width="2"/>
        <path d="M495 416l76-5 25 12-118 8z" fill="#30394b" stroke="#697b99" stroke-width="2"/>
        <ellipse cx="542" cy="416" rx="96" ry="16" fill="var(--studio-glow)" opacity=".5" filter="url(#studioSmallBlur)"/>
        <text x="529" y="268" text-anchor="middle" font-family="system-ui" font-size="19" font-weight="800" letter-spacing="5" fill="#ccb6e8" opacity=".62">DROPZONE</text>
        <text x="529" y="287" text-anchor="middle" font-family="system-ui" font-size="9" font-weight="650" letter-spacing="5" fill="#a773ef" opacity=".75">LEVEL UP YOUR SETUP</text>
      </g>

      <!-- Keyboard and mouse on desktop -->
      <g filter="url(#studioDrop)">
        <path d="M453 435l146-8 34 25-156 13z" fill="#202737" stroke="#73829a" stroke-width="3"/>
        <path d="M476 443l126-7 11 6-130 9zM481 455l127-9" stroke="var(--studio-glow)" stroke-width="3" stroke-dasharray="8 5" filter="url(#studioNeon)"/>
        <path d="M659 421q23-6 31 13l-8 20-27 1-6-18z" fill="#222c41" stroke="#7c89a5" stroke-width="3"/>
        <path d="M665 424l5 14" stroke="#a479f4" stroke-width="4" filter="url(#studioNeon)"/>
        <path d="M418 454l265-18" stroke="#a360ff" stroke-opacity=".12" stroke-width="8" filter="url(#studioSmallBlur)"/>
      </g>

      <!-- Ergonomic chair foreground -->
      <g filter="url(#studioDrop)">
        <path d="M191 270q-29 10-32 51l-13 111q-4 25 17 38l61 13q28 1 42-21l26-127q12-56-23-65l-78 0z" fill="url(#studioChair)" stroke="#818ba7" stroke-width="5"/>
        <path d="M200 291q-27 9-26 41l-10 105q18 19 55 22l30-141q3-24-24-28z" fill="#252e48" stroke="#6f7c99" stroke-width="4"/>
        <path d="M191 309l35-7M174 433l54 18" stroke="var(--studio-glow)" stroke-width="3" opacity=".55"/>
        <path d="M177 470q49 14 92-9l37 14q-13 30-55 34l-74-3z" fill="#414b64" stroke="#7b879d" stroke-width="4"/>
        <path d="M234 496l-5 58h14l5-58z" fill="#4e5b70"/>
        <path d="M234 549l-84 34m84-34 83 22m-82-23-32 47m32-47 59 50" stroke="#515d76" stroke-width="10" stroke-linecap="round"/>
        <circle cx="150" cy="586" r="9" fill="#111722"/><circle cx="317" cy="575" r="9" fill="#111722"/>
        <circle cx="201" cy="599" r="9" fill="#111722"/><circle cx="295" cy="603" r="9" fill="#111722"/>
      </g>
      <g fill="none" stroke="#9d71f0" stroke-width="2" stroke-opacity=".1">
        <path d="M15 15H985V625H15zM25 25h60M915 25h60M25 615h60M915 615h60"/>
      </g>
    </svg>

    <div class="studio-scene-overlay" aria-hidden="true">
      <span>DROPZONE / CONFIGURATOR</span>
      <span class="studio-live">● {{ locale === 'fa' ? 'پیش‌نمایش زنده' : 'LIVE PREVIEW' }}</span>
    </div>
    <button
      v-for="point in hotspots"
      :key="point.slot"
      type="button"
      class="studio-hotspot"
      :class="{ 'is-active': activeSlot === point.slot }"
      :style="{ left: point.x + '%', top: point.y + '%' }"
      :aria-label="locale === 'fa' ? 'انتخاب ' + label(point.slot) : 'Choose ' + label(point.slot)"
      :aria-pressed="activeSlot === point.slot"
      :title="name(point.slot)"
      @click="emit('select', point.slot)"
    >
      <span class="studio-hotspot-core">+</span>
      <span class="studio-hotspot-label">{{ label(point.slot) }}</span>
    </button>
    <div class="studio-scene-bottom">
      <span>{{ locale === 'fa' ? 'برای انتخاب روی نقاط نورانی بزن' : 'CLICK THE GLOWING DOTS TO CUSTOMIZE' }}</span>
      <span>01 / 05</span>
    </div>
  </div>
</template>
