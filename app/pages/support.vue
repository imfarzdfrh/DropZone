<script setup lang="ts">
const { t, locale } = useLocale();
const supportEmail = computed(() => String(useRuntimeConfig().public.supportEmail || '').trim());
const supportAvailable = computed(() => /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(supportEmail.value));
const L = (en: string, fa: string) => locale.value === 'fa' ? fa : en;
useSeoMeta({
  title: () => t('Support | Dropzone'),
  description: () => t('Get help with your Dropzone order or account.'),
});

const statusMessage = ref('');
const supportTopics = [
  { label: 'Order question', value: 'order' },
  { label: 'Account help', value: 'account' },
  { label: 'Something else', value: 'other' },
];

function submitSupportRequest(event: Event) {
  if (!supportAvailable.value) {
    statusMessage.value = L('Support contact is not configured yet.', 'راه ارتباطی پشتیبانی هنوز تنظیم نشده است.');
    return;
  }
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  const data = new FormData(form);
  const name = String(data.get('name') || '').trim().slice(0, 120);
  const email = String(data.get('email') || '').trim().slice(0, 254);
  const topic = String(data.get('topic') || 'other').trim().slice(0, 80);
  const message = String(data.get('message') || '').trim().slice(0, 5000);
  if (!name || !email || !message) {
    statusMessage.value = L('Please complete all fields.', 'لطفاً تمام فیلدها را کامل کنید.');
    return;
  }
  const subject = 'DropZone support - ' + topic;
  const body = ['Name: ' + name, 'Email: ' + email, 'Topic: ' + topic, '', message].join('\\n');
  window.location.href = `mailto:${supportEmail.value}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  statusMessage.value = L('Your email application will open; press Send there to deliver your request.', 'برنامه ایمیل باز می‌شود؛ برای ارسال درخواست، دکمه ارسال را در آن بزنید.');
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
        <form class="support-form" @submit.prevent="submitSupportRequest">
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
            {{ t('Send a message') }} <StoreIcon name="arrow" :size="18" />
          </Button>
          <p v-if="statusMessage" class="support-status" role="status">{{ statusMessage }}</p>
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
        <a v-if="supportAvailable" class="support-email" :href="'mailto:' + supportEmail"
          ><span>{{ t('Still stuck? Email us') }}</span><b>{{ supportEmail }} <StoreIcon name="arrow" :size="16" /></b></a
        >
        <p v-else class="support-status" role="status">{{ L('Support contact is not configured yet.', 'راه ارتباطی پشتیبانی هنوز تنظیم نشده است.') }}</p>
      </div>
    </section>
    <SiteFooter />
  </main>
</template>
