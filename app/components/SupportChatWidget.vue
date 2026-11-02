<script setup lang="ts">
import { Headphones, Mail, Send, X } from '@lucide/vue';

const { t, locale } = useLocale();
const { supportEmail, supportAvailable } = useSupportContact();
const L = (en: string, fa: string) => locale.value === 'fa' ? fa : en;
const route = useRoute();
const isOpen = ref(false);
const message = ref('');
const topic = ref('');
const statusMessage = ref('');
const inputRef = ref<HTMLTextAreaElement | null>(null);
const launcherRef = ref<HTMLButtonElement | null>(null);

const quickTopics = [
  { label: 'Order status', message: 'I have a question about my order status.' },
  { label: 'Account assistance', message: 'I need help with my account.' },
  { label: 'Other question', message: 'I have another question for support.' },
];

async function openPanel() {
  isOpen.value = true;
  statusMessage.value = '';
  await nextTick();
  inputRef.value?.focus();
}

function closePanel() {
  isOpen.value = false;
  launcherRef.value?.focus();
}

function togglePanel() {
  if (isOpen.value) closePanel();
  else void openPanel();
}

async function selectTopic(label: string, sample: string) {
  topic.value = label;
  message.value = t(sample);
  statusMessage.value = '';
  await nextTick();
  inputRef.value?.focus();
}

function openEmail() {
  const text = message.value.trim();
  if (!text) {
    inputRef.value?.focus();
    return;
  }
  if (!supportAvailable.value) {
    statusMessage.value = L('Support email is not configured yet.', 'ایمیل پشتیبانی هنوز تنظیم نشده است.');
    return;
  }
  const subject = `DropZone Support — ${topic.value ? t(topic.value) : t('General inquiry')}`;
  const body = [t('Hello DropZone team,'), '', text].join('\n');
  const href = `mailto:${supportEmail.value}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  // No chat service is connected yet. Only the user's email client can send this.
  statusMessage.value = t('Your email app will open. Press Send there to deliver your message.');
  window.location.href = href;
}

watch(
  () => route.fullPath,
  () => {
    isOpen.value = false;
    statusMessage.value = '';
  },
);
</script>

<template>
  <aside class="dz-chat-widget" :aria-label="t('Customer support')">
    <Transition name="dz-chat-pop">
      <section
        v-if="isOpen"
        id="dz-support-panel"
        class="dz-chat-panel"
        role="dialog"
        :aria-label="t('Chat with support')"
        :aria-describedby="'dz-chat-availability'"
        @keydown.esc.stop.prevent="closePanel"
      >
        <header class="dz-chat-header">
          <div class="dz-chat-heading">
            <span class="dz-chat-avatar" aria-hidden="true"><Headphones :size="22" /></span>
            <div>
              <strong>{{ t('DropZone support') }}</strong>
              <span>{{ t('Email-based support') }}</span>
            </div>
          </div>
          <button
            type="button"
            class="dz-chat-close"
            :aria-label="t('Close support chat')"
            @click="closePanel"
          >
            <X :size="20" aria-hidden="true" />
          </button>
        </header>

        <div class="dz-chat-content">
          <p id="dz-chat-availability" class="dz-chat-availability">
            {{ supportAvailable ? t('Need help? Write your message and send it through your email app.') : L('Support email is not configured yet.', 'ایمیل پشتیبانی هنوز تنظیم نشده است.') }}
          </p>

          <div class="dz-chat-greeting">
            <span class="dz-chat-bot-mark" aria-hidden="true">D</span>
            <p class="dz-chat-bubble">
              {{ t('Hello! How can we help you today? Choose a topic or write your message below.') }}
            </p>
          </div>

          <div class="dz-chat-topics" role="group" :aria-label="t('Common support topics')">
            <button
              v-for="item in quickTopics"
              :key="item.label"
              type="button"
              class="dz-chat-topic"
              :aria-pressed="topic === item.label"
              @click="selectTopic(item.label, item.message)"
            >
              {{ t(item.label) }}
            </button>
          </div>
        </div>

        <form class="dz-chat-compose" @submit.prevent="openEmail">
          <label for="dz-support-message">{{ t('Your message to support') }}</label>
          <textarea
            id="dz-support-message"
            ref="inputRef"
            v-model="message"
            rows="3"
            maxlength="1500"
            :placeholder="t('Type your message here...')"
            @keydown.enter.exact.prevent="openEmail"
          />
          <div class="dz-chat-compose-actions">
            <NuxtLink to="/support" class="dz-chat-help-link" @click="isOpen = false">
              {{ t('Help center') }}
            </NuxtLink>
            <button class="dz-chat-send" type="submit" :disabled="!message.trim() || !supportAvailable">
              <Mail :size="17" aria-hidden="true" />
              {{ t('Open email') }}
              <Send :size="15" aria-hidden="true" />
            </button>
          </div>
          <p v-if="statusMessage" class="dz-chat-status" role="status">{{ statusMessage }}</p>
          <p class="dz-chat-disclaimer">
            {{ t('Your message is only sent after you confirm it in your email app.') }}
          </p>
        </form>
      </section>
    </Transition>

    <button
      ref="launcherRef"
      class="dz-chat-launcher"
      type="button"
      :aria-label="t(isOpen ? 'Close support chat' : 'Chat with support')"
      :aria-expanded="isOpen"
      aria-controls="dz-support-panel"
      @click="togglePanel"
    >
      <X v-if="isOpen" class="dz-chat-close-icon" :size="20" :stroke-width="1.9" aria-hidden="true" />
      <svg
        v-else
        class="dz-chat-robot"
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <!-- Custom inline icon: crisp at 46 px; no external image request. -->
        <path class="dz-chat-robot-antenna" d="M24 8V5" stroke-linecap="round" />
        <circle class="dz-chat-robot-antenna-tip" cx="24" cy="4.1" r="2" />
        <path class="dz-chat-robot-band" d="M9 25v-1a15 15 0 0 1 30 0v1" stroke-linecap="round" />
        <rect class="dz-chat-robot-face" x="12.5" y="13" width="23" height="24" rx="9" />
        <rect class="dz-chat-robot-ear" x="7" y="23" width="6" height="11" rx="3" />
        <rect class="dz-chat-robot-ear" x="35" y="23" width="6" height="11" rx="3" />
        <rect class="dz-chat-robot-eye" x="19" y="23" width="3.7" height="7" rx="1.85" />
        <rect class="dz-chat-robot-eye" x="26" y="23" width="3.7" height="7" rx="1.85" />
        <path class="dz-chat-robot-mic" d="M39 33v2a5 5 0 0 1-5 5h-5" stroke-linecap="round" />
        <rect class="dz-chat-robot-mic-tip" x="25" y="37.6" width="7" height="4.5" rx="2.25" />
      </svg>
      <span v-if="!isOpen" class="dz-chat-tooltip" aria-hidden="true">
        {{ t('Chat with support') }}
      </span>
    </button>
  </aside>
</template>

<style scoped>
.dz-chat-widget {
  position: fixed;
  z-index: 90;
  inset-inline-end: clamp(16px, 3vw, 30px);
  bottom: max(20px, env(safe-area-inset-bottom));
  width: 46px;
  font-family: inherit;
  line-height: 1.5;
}

/* Compact frosted-glass launcher with a two-tone neon headset robot. */
.dz-chat-launcher {
  position: relative;
  isolation: isolate;
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  padding: 0;
  border: 1px solid rgb(105 204 226 / 44%);
  border-radius: 15px;
  background:
    linear-gradient(135deg, rgb(255 255 255 / 11%), transparent 32%) padding-box,
    linear-gradient(150deg, rgb(20 49 69 / 94%), rgb(10 19 35 / 96%) 70%, rgb(51 35 27 / 90%)) border-box;
  color: #e6faff;
  cursor: pointer;
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 18%),
    0 10px 25px rgb(0 0 0 / 28%),
    -3px -3px 16px rgb(55 215 240 / 12%),
    3px 4px 17px rgb(255 161 69 / 10%);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  transition: transform 230ms ease, box-shadow 230ms ease, border-color 230ms ease;
  animation: dz-chat-soft-glow 5s ease-in-out infinite;
}

/* Thin animated accent rim, kept behind the robot without covering it. */
.dz-chat-launcher::before {
  position: absolute;
  z-index: 0;
  inset: -1px;
  padding: 1px;
  border-radius: inherit;
  background: conic-gradient(from 20deg,
    rgb(255 174 84 / 92%), transparent 72deg,
    rgb(61 211 241 / 20%) 150deg, rgb(53 215 236 / 93%) 225deg,
    transparent 302deg, rgb(255 174 84 / 92%));
  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  mask-composite: exclude;
  content: '';
  pointer-events: none;
  opacity: .76;
  transition: opacity 220ms ease;
}

.dz-chat-launcher::after {
  position: absolute;
  z-index: 0;
  inset: 5px;
  border-radius: 11px;
  background: radial-gradient(circle at 24% 18%, rgb(51 207 231 / 13%), transparent 65%);
  content: '';
  pointer-events: none;
}

.dz-chat-robot {
  position: relative;
  z-index: 1;
  display: block;
  width: 34px;
  height: 34px;
  overflow: visible;
  filter: drop-shadow(0 0 4px rgb(71 220 241 / 23%));
  transition: transform 240ms cubic-bezier(.2,.8,.2,1.2), filter 240ms ease;
}

.dz-chat-robot-face {
  fill: rgb(8 22 38 / 68%);
  stroke: #d1faff;
  stroke-width: 2;
}
.dz-chat-robot-band,
.dz-chat-robot-antenna {
  stroke: #7de5fa;
  stroke-width: 2.2;
}
.dz-chat-robot-antenna-tip {
  fill: #ffc36d;
  filter: drop-shadow(0 0 2px rgb(255 188 98 / 70%));
}
.dz-chat-robot-ear {
  fill: #26bfe6;
  stroke: #8cf4ff;
  stroke-width: 1.4;
}
.dz-chat-robot-eye {
  fill: #85f6ff;
  filter: drop-shadow(0 0 2px rgb(96 226 246 / 70%));
}
.dz-chat-robot-mic {
  stroke: #ffc579;
  stroke-width: 2;
}
.dz-chat-robot-mic-tip {
  fill: #ffb658;
  stroke: #ffe8ac;
  stroke-width: 1;
}
.dz-chat-close-icon {
  position: relative;
  z-index: 1;
  color: #e7f9ff;
}

.dz-chat-launcher:hover,
.dz-chat-launcher[aria-expanded='true'] {
  animation: none;
  transform: translateY(-3px);
  border-color: rgb(101 228 247 / 78%);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 22%),
    0 14px 26px rgb(0 0 0 / 36%),
    -3px -3px 20px rgb(55 215 240 / 28%),
    4px 5px 22px rgb(255 161 69 / 20%);
}

.dz-chat-launcher:hover::before,
.dz-chat-launcher:focus-visible::before {
  opacity: 1;
}

.dz-chat-launcher:hover .dz-chat-robot,
.dz-chat-launcher:focus-visible .dz-chat-robot {
  transform: translateY(-1px) scale(1.06);
  filter: drop-shadow(0 0 5px rgb(71 220 241 / 44%));
}

.dz-chat-launcher:active {
  transform: translateY(0) scale(.97);
}
.dz-chat-launcher:focus-visible,
.dz-chat-panel :is(button, a):focus-visible {
  outline: 2px solid #5bf5e5;
  outline-offset: 3px;
}

@keyframes dz-chat-soft-glow {
  0%, 100% {
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 18%),
      0 10px 25px rgb(0 0 0 / 28%),
      -3px -3px 16px rgb(55 215 240 / 12%),
      3px 4px 17px rgb(255 161 69 / 10%);
  }
  50% {
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 18%),
      0 10px 25px rgb(0 0 0 / 28%),
      -3px -3px 20px rgb(55 215 240 / 24%),
      3px 4px 19px rgb(255 161 69 / 18%);
  }
}
.dz-chat-tooltip {
  position: absolute;
  inset-inline-end: calc(100% + 12px);
  top: 50%;
  transform: translateY(-50%);
  white-space: nowrap;
  border: 1px solid #3b4c58;
  border-radius: 9px;
  padding: 8px 12px;
  color: #f3f6f9;
  background: #1a2531;
  font-size: 12px;
  font-weight: 600;
  opacity: 0;
  pointer-events: none;
  transition: opacity 180ms ease;
  box-shadow: 0 8px 22px rgb(0 0 0 / 25%);
}
.dz-chat-launcher:hover .dz-chat-tooltip,
.dz-chat-launcher:focus-visible .dz-chat-tooltip {
  opacity: 1;
}
.dz-chat-panel {
  position: absolute;
  inset-inline-end: 0;
  bottom: calc(100% + 14px);
  display: flex;
  flex-direction: column;
  width: min(375px, calc(100vw - 32px));
  max-height: min(620px, calc(100dvh - 116px));
  overflow: hidden;
  border: 1px solid rgb(103 189 224 / 30%);
  border-radius: 19px;
  color: #f3f6fa;
  background: #111e2e;
  box-shadow: 0 22px 60px rgb(0 0 0 / 51%), 0 0 25px rgb(44 193 226 / 9%);
  text-align: start;
}
.dz-chat-header {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 15px 18px;
  background: linear-gradient(110deg, #21364b, #15263a);
  border-bottom: 1px solid rgb(108 165 197 / 24%);
}
.dz-chat-heading {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
}
.dz-chat-avatar {
  flex: 0 0 44px;
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border: 1px solid rgb(91 245 229 / 23%);
  border-radius: 14px;
  color: #5bf5e5;
  background: rgb(91 245 229 / 9%);
}
.dz-chat-heading strong {
  display: block;
  font-size: 15px;
  color: #fff;
}
.dz-chat-heading span:not(.dz-chat-avatar) {
  display: block;
  margin-top: 3px;
  color: #a9bec9;
  font-size: 12px;
}
.dz-chat-close {
  display: grid;
  place-items: center;
  flex: 0 0 38px;
  width: 38px;
  height: 38px;
  padding: 0;
  background: transparent;
  color: #ccd6de;
  border: 1px solid transparent;
  border-radius: 10px;
  cursor: pointer;
}
.dz-chat-close:hover {
  background: #2c3d49;
  color: #fff;
}
.dz-chat-content {
  min-height: 0;
  overflow-y: auto;
  flex: 1;
  padding: 19px 17px 16px;
}
.dz-chat-availability {
  margin: 0 0 20px;
  padding: 9px 11px;
  border: 1px solid #3b4650;
  border-radius: 10px;
  background: #1b2733;
  color: #b7c7d2;
  font-size: 12px;
  line-height: 1.7;
}
.dz-chat-greeting {
  display: flex;
  align-items: start;
  gap: 9px;
}
.dz-chat-bot-mark {
  flex: 0 0 31px;
  height: 31px;
  display: grid;
  place-items: center;
  border-radius: 11px;
  font: 900 17px/1 sans-serif;
  color: #15202c;
  background: #efad4b;
}
.dz-chat-bubble {
  margin: 0;
  padding: 13px 14px;
  border-radius: 13px;
  border-start-start-radius: 4px;
  background: #253441;
  color: #f1f5f7;
  font-size: 13px;
  line-height: 1.85;
}
.dz-chat-topics {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-block: 17px 2px;
}
.dz-chat-topic {
  padding: 8px 12px;
  min-height: 36px;
  border-radius: 10px;
  border: 1px solid #3c5866;
  background: #182631;
  color: #c3d7e1;
  font-size: 12px;
  cursor: pointer;
  transition: background 180ms ease, border-color 180ms ease;
}
.dz-chat-topic:hover,
.dz-chat-topic[aria-pressed='true'] {
  color: #5bf5e5;
  border-color: #438e95;
  background: #1f3840;
}
.dz-chat-compose {
  flex-shrink: 0;
  padding: 14px 17px 16px;
  border-top: 1px solid #31414d;
  background: #192431;
}
.dz-chat-compose label {
  display: block;
  margin-bottom: 9px;
  color: #d9e4e9;
  font-size: 12px;
  font-weight: 700;
}
.dz-chat-compose textarea {
  display: block;
  width: 100%;
  min-height: 72px;
  max-height: 130px;
  resize: vertical;
  border: 1px solid #425563;
  border-radius: 11px;
  background: #111b25;
  color: #f5f7f9;
  padding: 11px 12px;
  font: inherit;
  font-size: 14px !important;
  line-height: 1.7;
  outline: none;
}
.dz-chat-compose textarea::placeholder {
  color: #899eab;
}
.dz-chat-compose-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 12px;
}
.dz-chat-help-link {
  color: #b0c4d0;
  text-decoration: underline;
  text-underline-offset: 3px;
  font-size: 12px;
}
.dz-chat-help-link:hover {
  color: #5bf5e5;
}
.dz-chat-send {
  min-height: 42px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 9px 14px;
  border: 0;
  border-radius: 10px;
  color: #182029;
  background: linear-gradient(125deg, #f5c576, #eda343);
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
}
.dz-chat-send:hover:not(:disabled) {
  filter: brightness(1.08);
}
.dz-chat-send:disabled {
  opacity: 0.46;
  cursor: not-allowed;
}
.dz-chat-status,
.dz-chat-disclaimer {
  margin: 10px 0 0;
  color: #a9bbc8;
  font-size: 11px;
  line-height: 1.7;
}
.dz-chat-status {
  color: #5bf5e5;
}
.dz-chat-pop-enter-active,
.dz-chat-pop-leave-active {
  transition: opacity 200ms ease, transform 230ms cubic-bezier(.2, .8, .2, 1);
  transform-origin: bottom right;
}
.dz-chat-pop-enter-from,
.dz-chat-pop-leave-to {
  opacity: 0;
  transform: translateY(12px) scale(.96);
}
@media (max-width: 640px) {
  .dz-chat-widget {
    inset-inline-end: 14px;
    bottom: max(14px, env(safe-area-inset-bottom));
    width: 46px;
  }
  .dz-chat-launcher {
    width: 46px;
    height: 46px;
    border-radius: 15px;
  }
  .dz-chat-tooltip { display: none; }
  .dz-chat-panel {
    width: min(370px, calc(100vw - 28px));
    max-height: calc(100dvh - 102px);
  }
  .dz-chat-content {
    padding: 15px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .dz-chat-launcher,
  .dz-chat-tooltip,
  .dz-chat-topic,
  .dz-chat-pop-enter-active,
  .dz-chat-pop-leave-active {
    transition: none;
  }
  .dz-chat-launcher,
  .dz-chat-robot {
    animation: none;
  }
  .dz-chat-robot {
    transition: none;
  }
  .dz-chat-launcher:hover,
  .dz-chat-launcher:hover .dz-chat-robot {
    transform: none;
  }
}
</style>
