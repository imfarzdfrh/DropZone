<script setup lang="ts">
type CartAction = () => void | Promise<unknown>
type MotionPhase = 'idle' | 'moving' | 'success' | 'error'

interface Props {
  action: CartAction
  label: string
  successLabel: string
  errorLabel: string
  ariaLabel?: string
  disabled?: boolean
  tone?: 'primary' | 'outline'
  size?: 'sm' | 'md' | 'lg'
  block?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  ariaLabel: undefined,
  disabled: false,
  tone: 'outline',
  size: 'md',
  block: false,
})

const emit = defineEmits<{
  success: []
  error: [error: unknown]
}>()

const phase = ref<MotionPhase>('idle')
const pending = ref(false)
let animationTimer: ReturnType<typeof setTimeout> | undefined
let resetTimer: ReturnType<typeof setTimeout> | undefined

function clearTimers() {
  clearTimeout(animationTimer)
  clearTimeout(resetTimer)
}

function resetLater() {
  resetTimer = setTimeout(() => {
    phase.value = 'idle'
  }, 1300)
}

async function add() {
  if (props.disabled || pending.value || phase.value !== 'idle') return

  pending.value = true
  try {
    // A live Commerce cart must confirm persistence before showing "Added".
    await props.action()
  } catch (error: unknown) {
    pending.value = false
    phase.value = 'error'
    emit('error', error)
    resetLater()
    return
  }

  pending.value = false
  emit('success')
  phase.value = 'moving'
  clearTimers()

  // Respect users who opt out of animation; keep the successful feedback.
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    phase.value = 'success'
    resetLater()
    return
  }

  animationTimer = setTimeout(() => {
    phase.value = 'success'
    resetLater()
  }, 820)
}

onBeforeUnmount(clearTimers)
</script>

<template>
  <button
    type="button"
    class="dz-cart-motion"
    :class="[
      'dz-cart-motion--' + tone,
      'dz-cart-motion--' + size,
      {
        'dz-cart-motion--block': block,
        'is-moving': phase === 'moving',
        'is-success': phase === 'success',
        'is-error': phase === 'error',
        'is-pending': pending,
      },
    ]"
    :disabled="disabled || pending || phase !== 'idle'"
    :aria-busy="pending ? 'true' : undefined"
    :aria-label="phase === 'error' ? errorLabel : phase === 'idle' ? (ariaLabel || label) : successLabel"
    @click="add"
  >
    <span class="dz-cart-motion-copy" aria-live="polite" aria-atomic="true">
      <template v-if="phase === 'idle' || phase === 'moving'">
        <span v-if="!pending && !disabled && phase === 'idle'" class="dz-cart-motion-plus" aria-hidden="true">+</span>
        <span>{{ label }}</span>
        <span v-if="pending" class="dz-cart-motion-spinner" aria-hidden="true" />
      </template>
      <template v-else-if="phase === 'error'">
        <span aria-hidden="true">!</span><span>{{ errorLabel }}</span>
      </template>
      <template v-else>
        <span v-if="phase === 'success'" class="dz-cart-motion-check" aria-hidden="true">✓</span>
        <span>{{ successLabel }}</span>
      </template>
    </span>
    <span v-if="phase === 'moving'" class="dz-cart-motion-vehicle" aria-hidden="true">
      <StoreIcon name="cart" :size="21" />
    </span>
    <span v-if="phase === 'moving'" class="dz-cart-motion-trail" aria-hidden="true" />
  </button>
</template>

<style scoped>
.dz-cart-motion {
  position: relative;
  isolation: isolate;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 0;
  min-height: 44px;
  padding: 10px 22px;
  overflow: hidden;
  border: 1px solid;
  border-radius: 999px;
  color: #f6f2ea;
  background: #211f2c;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.3;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color 180ms ease, background-color 180ms ease, box-shadow 180ms ease;
}
.dz-cart-motion--block { width: 100%; }
.dz-cart-motion--sm { min-height: 44px; padding-inline: 15px; font-size: 12px; }
.dz-cart-motion--lg { min-height: 48px; padding-inline: 24px; font-size: 15px; }
.dz-cart-motion--outline {
  color: #f5f1ed;
  border-color: #665b52;
  background: #201f29;
}
.dz-cart-motion--primary {
  color: #1c1d23;
  border-color: #efac49;
  background: #efac49;
}
.dz-cart-motion:hover:not(:disabled) {
  border-color: #f5b862;
  box-shadow: 0 0 0 1px #f5b86233, 0 0 16px #efac4926;
}
.dz-cart-motion--outline:hover:not(:disabled) { background: #2c2731; }
.dz-cart-motion--primary:hover:not(:disabled) { background: #ffd18a; }
.dz-cart-motion:focus-visible { outline: 2px solid #ffca79; outline-offset: 3px; }
.dz-cart-motion:disabled { cursor: default; }
.dz-cart-motion:disabled:not(.is-moving):not(.is-success):not(.is-error):not(.is-pending) {
  opacity: .5;
  cursor: not-allowed;
}
.dz-cart-motion-copy {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 0;
  text-align: center;
}
.dz-cart-motion-plus { font-size: 19px; font-weight: 500; line-height: .8; }
.dz-cart-motion-check { font-size: 17px; font-weight: 800; }
.is-moving .dz-cart-motion-copy { animation: dz-cart-text-out 180ms ease both; }
.is-success .dz-cart-motion-copy { animation: dz-cart-text-in 320ms cubic-bezier(.19,.9,.3,1) both; }
.is-error { border-color: #e1a08a; color: #ffe0d5; background: #432c32; }
.dz-cart-motion-spinner {
  width: 13px;
  height: 13px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: dz-cart-spin 700ms linear infinite;
}
.dz-cart-motion-vehicle {
  position: absolute;
  z-index: 2;
  left: -30px;
  top: 50%;
  width: 26px;
  height: 26px;
  display: grid;
  place-items: center;
  pointer-events: none;
  filter: drop-shadow(0 0 5px #ffcf89aa);
  animation: dz-cart-ride 820ms cubic-bezier(.2,.55,.4,1) both;
}
.dz-cart-motion-trail {
  position: absolute;
  z-index: 0;
  top: 50%;
  left: 42%;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #fff4bd;
  box-shadow: -12px -7px 0 -1px #ffd17a, 11px 5px 0 -1px #ffd17a;
  animation: dz-cart-spark 820ms ease-out both;
}
@keyframes dz-cart-text-out {
  to { opacity: 0; transform: translateY(-7px) scale(.96); }
}
@keyframes dz-cart-text-in {
  from { opacity: 0; transform: translateY(9px) scale(.96); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes dz-cart-ride {
  0% { left: -30px; opacity: 0; transform: translateY(-42%) rotate(-14deg) scale(.75); }
  16% { opacity: 1; }
  55% { left: 48%; opacity: 1; transform: translateY(-50%) rotate(6deg) scale(1.05); }
  80% { opacity: 1; }
  100% { left: calc(100% + 28px); opacity: 0; transform: translateY(-75%) rotate(-10deg) scale(.8); }
}
@keyframes dz-cart-spark {
  0%, 28% { opacity: 0; transform: translate(-15px, 7px) scale(.3); }
  47% { opacity: 1; transform: translate(0, 0) scale(1); }
  72%, 100% { opacity: 0; transform: translate(26px, -9px) scale(.2); }
}
@keyframes dz-cart-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) {
  .dz-cart-motion, .dz-cart-motion-copy { transition: none; animation: none !important; }
  .dz-cart-motion-vehicle, .dz-cart-motion-trail, .dz-cart-motion-spinner { animation: none; }
}
</style>
