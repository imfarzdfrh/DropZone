<script setup lang="ts">
const { t, locale } = useLocale();
useSeoMeta({
  title: () => t('Support | Dropzone'),
  description: () => t('Get help with your Dropzone order or account.'),
});

const emailDraft = ref('');
const statusMessage = computed(() => locale.value === 'fa'
  ? 'پیام آماده است. برای ارسال، برنامه ایمیل را باز کن و ارسال را آنجا تأیید کن؛ هنوز تیکت یا پیام خودکاری ثبت نشده.'
  : 'Your email draft is ready. Open your email app and press Send there. No support ticket has been created automatically.');
const supportTopics = [
  { label: 'Order question', value: 'order' },
  { label: 'Account help', value: 'account' },
  { label: 'Something else', value: 'other' },
];
function clearDraft() {
  emailDraft.value = '';
}
function submitSupportRequest(event: Event) {
  const form = event.currentTarget;
  if (!(form instanceof HTMLFormElement) || !form.reportValidity()) return;
  const fields = new FormData(form);
  const name = String(fields.get('name') || '').trim().slice(0, 100);
  const email = String(fields.get('email') || '').trim().slice(0, 200);
  const selectedTopic = String(fields.get('topic') || '').trim();
  const topic = supportTopics.find((item) => item.value === selectedTopic);
  const message = String(fields.get('message') || '').trim().slice(0, 1500);
  if (!name || !email || !topic || !message) return;
  const subject = `DropZone Support — ${topic.label}`;
  const body = [
    `Name: ${name}`, `Email: ${email}`, `Topic: ${topic.label}`, '', message,
  ].join('\n');
  // Frontend-only: compose a mailto URL, never claim that a message was sent.
  emailDraft.value = `mailto:support@dropzone.gg?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
</script>

<template>
  <main class="storefront">
    <SiteHeader />
    <section class="standard-hero support-hero">
      <span class="eyebrow"><span /> {{ t('REAL PEOPLE. PLAYER FIRST.') }}</span>
      <h1>{{ t('Need a hand?') }}<br ><em>{{ t('We’ve got you.') }}</em></h1>
      <p>{{ t('Order question, account hiccup, or just need a little direction? Start here.') }}</p>
    </section>

    <section class="support-layout">
      <div class="support-contact">
        <div class="support-panel-head"><span>{{ t('01 / CONTACT') }}</span><span class="live-dot" /></div>
        <h2>{{ t('Talk to the team.') }}</h2>
        <p>{{ t('Send a note and include your order number if you have one. We’ll take it from there.') }}</p>
        <form class="support-form" @submit.prevent="submitSupportRequest" @input="clearDraft" @change="clearDraft">
          <FormField label="Your name" input-id="support-name" required class="support-field">
            <Input
              id="support-name"
              name="name"
              autocomplete="name"
              placeholder="Player name"
              required
            />
          </FormField>
          <FormField label="Email address" input-id="support-email" required class="support-field">
            <Input
              id="support-email"
              name="email"
              type="email"
              autocomplete="email"
              placeholder="you@example.com"
              required
            />
          </FormField>
          <FormField
            label="What can we help with?"
            input-id="support-topic"
            required
            class="support-field"
          >
            <Select
              id="support-topic"
              name="topic"
              :options="supportTopics"
              placeholder="Select a topic"
              required
            />
          </FormField>
          <FormField label="Your message" input-id="support-message" required class="support-field">
            <Textarea
              id="support-message"
              name="message"
              :rows="4"
              placeholder="Give us the details..."
              required
            />
          </FormField>
          <Button class="button-primary support-submit" type="submit" variant="primary" block>
            {{ locale === 'fa' ? 'آماده‌سازی ایمیل' : 'Prepare email draft' }} <StoreIcon name="arrow" :size="18" />
          </Button>
          <div v-if="emailDraft" class="support-status" role="status">
            <p>{{ statusMessage }}</p>
            <a class="support-draft-link" :href="emailDraft" rel="noopener">{{ locale === 'fa' ? 'باز کردن برنامه ایمیل' : 'Open email app' }}</a>
          </div>
          <p v-else class="support-status">{{ locale === 'fa' ? 'این فرم به بک‌اند متصل نیست؛ ارسال از طریق برنامه ایمیل خودت انجام می‌شود.' : 'No backend is connected; messages are sent only from your email app.' }}</p>
        </form>
      </div>

      <div class="support-faq">
        <div class="support-panel-head">
          <span>{{ t('02 / COMMON QUESTIONS') }}</span><span>{{ t('HELP DESK') }}</span>
        </div>
        <h2>{{ t('Quick answers.') }}</h2>
        <div class="faq-list">
          <details open>
            <summary>{{ t('Where is my order?') }}<span>+</span></summary>
            <p>
              {{ t('Check your confirmation details first. If something looks off, message us with the email used at checkout and your order number.') }}
            </p>
          </details>
          <details>
            <summary>{{ t('How do digital items arrive?') }}<span>+</span></summary>
            <p>
              {{ t('Each product includes its own delivery instructions. Read the listing details before checkout and follow the steps sent with your order.') }}
            </p>
          </details>
          <details>
            <summary>{{ t('Can I change or cancel an order?') }}<span>+</span></summary>
            <p>
              {{ t('Digital orders can be time-sensitive. Contact support as soon as possible and include your order number so we can review it.') }}
            </p>
          </details>
          <details>
            <summary>{{ t('How do I keep my account secure?') }}<span>+</span></summary>
            <p>
              {{ t('Use a unique password and never share your game login or verification codes with anyone.') }}
            </p>
          </details>
        </div>
        <a class="support-email" href="mailto:support@dropzone.gg"
          ><span>{{ t('Still stuck? Email us') }}</span><b>support@dropzone.gg <StoreIcon name="arrow" :size="16" /></b></a
        >
      </div>
    </section>
    <SiteFooter />
  </main>
</template>

<style scoped>
.support-status { display: grid; gap: 10px; font-size: 13px; line-height: 1.8; }
.support-status p { margin: 0; }
.support-draft-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  justify-self: start;
  min-height: 44px;
  padding: 10px 18px;
  border: 1px solid #e9a85a;
  border-radius: 10px;
  background: #efac49;
  color: #181e26;
  font-size: 14px;
  font-weight: 800;
  text-align: center;
}
.support-draft-link:hover { background: #ffd08d; }
.support-draft-link:focus-visible { outline: 2px solid #5bf5e5; outline-offset: 3px; }
@media (max-width: 480px) { .support-draft-link { justify-self: stretch; } }
</style>
