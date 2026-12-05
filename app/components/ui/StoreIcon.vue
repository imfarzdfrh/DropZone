<script lang="ts">
import {
  ChevronLeft,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  Search,
  ShoppingCart,
  ShoppingBag,
  Globe2,
  UserRound,
  Wallet,
  Gamepad2,
  Headphones,
  Cpu,
  Monitor,
  Cable,
  Armchair,
  Menu,
  X,
  Heart,
  SlidersHorizontal,
  Package,
  Download,
  LayoutGrid,
  ShieldCheck,
  Truck,
  LogOut,
  Settings,
  CreditCard,
  Keyboard,
  Mouse,
  HelpCircle,
  Share2,
  Mail,
  Eye,
  EyeOff,
} from '@lucide/vue';
const icons = {
  right: ChevronRight,
  left: ArrowLeft,
  check: Check,
  chevron: ChevronDown,
  next: ChevronRight,
  search: Search,
  cart: ShoppingCart,
  bag: ShoppingBag,
  globe: Globe2,
  user: UserRound,
  wallet: Wallet,
  gamepad: Gamepad2,
  headphones: Headphones,
  cpu: Cpu,
  monitor: Monitor,
  console: Cable,
  chair: Armchair,
  menu: Menu,
  close: X,
  heart: Heart,
  filter: SlidersHorizontal,
  package: Package,
  download: Download,
  grid: LayoutGrid,
  shield: ShieldCheck,
  truck: Truck,
  logout: LogOut,
  settings: Settings,
  card: CreditCard,
  keyboard: Keyboard,
  mouse: Mouse,
  help: HelpCircle,
  share: Share2,
  mail: Mail,
  eye: Eye,
  'eye-off': EyeOff,
};
</script>

<script setup lang="ts">
const props = withDefaults(defineProps<{ name: string; size?: number }>(), { size: 22 });
const { locale } = useLocale();
const icon = computed(() => {
  if (props.name === 'arrow') return locale.value === 'fa' ? ChevronLeft : ChevronRight;
  return Object.prototype.hasOwnProperty.call(icons, props.name)
    ? icons[props.name as keyof typeof icons]
    : Package;
});
</script>
<template>
  <component :is="icon" :size="size" :stroke-width="name === 'arrow' ? 3.4 : 1.7" aria-hidden="true" class="store-icon" />
</template>
