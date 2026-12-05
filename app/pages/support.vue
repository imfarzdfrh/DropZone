<script setup lang="ts">
const { t, locale } = useLocale();
const fa = computed(() => locale.value === 'fa');
const { supportEmail, supportAvailable } = useSupportContact();
useSeoMeta({
  title: () => t('Support | Dropzone'),
  description: () => t('Get help with your Dropzone order or account.'),
});

const emailDraft = ref('');
const statusMessage = computed(() => locale.value === 'fa'
  ? 'پیامت آماده است. برای ارسال، برنامه ایمیل را باز کن و گزینه ارسال را بزن.'
  : 'Your message is ready. Open your email app and press Send to contact us.');
const supportTopics = [
  { label: 'Order question', value: 'order' },
  { label: 'Account help', value: 'account' },
  { label: 'Something else', value: 'other' },
];
function clearDraft() {
  emailDraft.value = '';
}
function submitSupportRequest(event: Event) {
  if (!supportAvailable.value) return;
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
  emailDraft.value = `mailto:${supportEmail.value}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
</script>

<template>
  <main class="storefront dz-support-page">
    <SiteHeader />
    <div class="dz-support-shell">
    <section class="standard-hero support-hero">
      <div class="dz-support-hero-glow" aria-hidden="true"/>
      <div class="dz-support-hero-icon"><StoreIcon name="headphones" :size="32" /></div>
      <span class="eyebrow"><span /> {{ t('REAL PEOPLE. PLAYER FIRST.') }}</span>
      <h1>{{ t('Need a hand?') }}<br ><em>{{ t('We’ve got you.') }}</em></h1>
      <p>{{ t('Order question, account hiccup, or just need a little direction? Start here.') }}</p>
    </section>

    <div class="dz-support-highlights">
      <div><StoreIcon name="shield" :size="22" /><span>{{ fa ? 'راهنمایی امن حساب کاربری' : 'Account safety guidance' }}</span></div>
      <div><StoreIcon name="cart" :size="22" /><span>{{ fa ? 'پرسش‌های خرید و سفارش' : 'Shopping and order questions' }}</span></div>
      <div><StoreIcon name="help" :size="22" /><span>{{ fa ? 'پاسخ به سوالات پرتکرار' : 'Answers to common questions' }}</span></div>
    </div>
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
               :placeholder="fa ? 'نام شما' : 'Player name'"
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
               :placeholder="fa ? 'موضوع را انتخاب کنید' : 'Select a topic'"
              required
            />
          </FormField>
          <FormField label="Your message" input-id="support-message" required class="support-field">
            <Textarea
              id="support-message"
              name="message"
              :rows="4"
               :placeholder="fa ? 'موضوع و جزئیات درخواستتان را بنویسید...' : 'Give us the details...'"
              required
            />
          </FormField>
          <Button class="support-submit" type="submit" variant="primary" :disabled="!supportAvailable" block>
            {{ locale === 'fa' ? 'آماده‌سازی ایمیل' : 'Prepare email draft' }} <StoreIcon name="arrow" :size="18" />
          </Button>
          <div v-if="emailDraft" class="support-status" role="status">
            <p>{{ statusMessage }}</p>
            <a class="support-draft-link" :href="emailDraft" rel="noopener">{{ locale === 'fa' ? 'باز کردن برنامه ایمیل' : 'Open email app' }}</a>
          </div>
          <p v-else class="support-status" role="status">{{ !supportAvailable
            ? (fa ? 'ایمیل پشتیبانی هنوز تنظیم نشده است.' : 'Support email is not configured yet.')
            : (fa ? 'برای ارسال پیام، برنامه ایمیل شما باز می‌شود.' : 'To send your message, open your email app.') }}</p>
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
        <p v-else class="support-status" role="status">{{ fa ? 'راه ارتباطی پشتیبانی هنوز تنظیم نشده است.' : 'Support contact is not configured yet.' }}</p>
      </div>
    </section>
    </div>
    <SiteFooter />
  </main>
</template>


<style>
.dz-support-page { background: radial-gradient(ellipse at 50% 5%, var(--color-info-shade-15) 0%, var(--color-background) 56%, var(--color-background) 100%); }
.dz-support-page .dz-support-shell { width: min(1380px, calc(100% - 40px)); margin: 0 auto; padding: 35px 0 82px; }
.dz-support-page .support-hero {
 position:relative; isolation:isolate; overflow:hidden; display:flex; flex-direction:column;
 align-items:flex-start; justify-content:center; width:100%; min-height:310px;
 margin:0 0 18px; padding:clamp(28px,5vw,58px); border:1px solid var(--color-info-shade-45);
 border-radius:24px; background:linear-gradient(118deg,var(--color-surface) 0%,var(--color-primary-foreground) 58%,var(--color-raised) 100%);
 box-shadow:0 22px 60px color-mix(in srgb, var(--color-black) 33.33%, transparent), inset 0 1px color-mix(in srgb, var(--color-white) 8.63%, transparent); text-align:start;
}
.dz-support-page .support-hero .dz-support-hero-glow {position:absolute; z-index:-1; width:420px; height:420px; inset-inline-end:-90px; top:-130px; border-radius:50%; background:radial-gradient(circle,color-mix(in srgb, var(--color-info) 29.02%, transparent),transparent 70%); pointer-events:none;}
.dz-support-page .support-hero .dz-support-hero-icon {display:grid;place-items:center; width:62px;height:62px; margin-bottom:17px; border:1px solid color-mix(in srgb, var(--color-info-tint-50) 49.02%, transparent);border-radius:19px;background:color-mix(in srgb, var(--color-info-shade-30) 51.37%, transparent);color:var(--color-info-tint-75);box-shadow:0 0 30px color-mix(in srgb, var(--color-info-tint-25) 12.55%, transparent);}
.dz-support-page .support-hero .eyebrow {color:var(--color-info-tint-50);font-size:12px;letter-spacing:.12em;}
.dz-support-page .support-hero h1 {color:var(--color-white);font-size:clamp(34px,4.2vw,62px);line-height:1.14;margin:15px 0;}
.dz-support-page .support-hero h1 em {color:var(--color-primary-tint-50);font-style:normal;}
.dz-support-page .support-hero p {color:var(--color-muted);max-width:700px;font-size:clamp(14px,1.25vw,17px);line-height:1.85;margin:0;}
.dz-support-page .dz-support-highlights {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:0 0 22px;}
.dz-support-page .dz-support-highlights > div {display:flex;align-items:center;gap:12px;min-height:67px;padding:14px 18px;background:var(--color-surface);border:1px solid var(--color-info-shade-30);border-radius:14px;color:var(--color-foreground);font-size:13px;font-weight:650;}
.dz-support-page .dz-support-highlights .store-icon {color:var(--color-info-tint-25);flex-shrink:0;}
.dz-support-page .support-layout {display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,.85fr);gap:22px;align-items:stretch;width:100%;margin:0;padding:0;max-width:none;}
.dz-support-page .support-contact,.dz-support-page .support-faq {width:auto;min-width:0;padding:clamp(22px,3vw,34px);border:1px solid var(--color-info-shade-30);border-radius:20px;background:linear-gradient(145deg,var(--color-raised),var(--color-primary-foreground));box-shadow:0 14px 40px color-mix(in srgb, var(--color-black) 20%, transparent);}
.dz-support-page .support-panel-head {color:var(--color-info-tint-50);font-size:12px;letter-spacing:.12em;margin-bottom:19px;}
.dz-support-page .support-contact h2,.dz-support-page .support-faq h2 {font-size:clamp(22px,2vw,29px);line-height:1.35;color:var(--color-white);margin:0 0 12px;}
.dz-support-page .support-contact > p {color:var(--color-muted);font-size:14px;line-height:1.85;margin-bottom:24px;}
.dz-support-page .support-form {display:grid;gap:17px;}
.dz-support-page .support-form input,.dz-support-page .support-form select,.dz-support-page .support-form textarea {width:100%;border:1px solid var(--color-info-shade-45)!important;border-radius:11px!important;background:var(--color-primary-foreground)!important;color:var(--color-foreground)!important;min-height:48px;}
.dz-support-page .support-form textarea {min-height:116px;resize:vertical;}
.dz-support-page .support-form :is(input,select,textarea):focus {border-color:var(--color-info-tint-25)!important;box-shadow:0 0 0 3px color-mix(in srgb, var(--color-info-tint-25) 12.55%, transparent);outline:0;}
.dz-support-page .support-form label {display:block;color:var(--color-foreground);margin-bottom:7px;font-size:13px;}
.dz-support-page .support-submit { margin-top:5px; }
.dz-support-page .support-status {border:1px solid var(--color-info-shade-45);border-radius:10px;padding:12px;background:var(--color-info-shade-15);color:var(--color-info-tint-75);}
.dz-support-page .faq-list {display:grid;gap:10px;margin-top:23px;}
.dz-support-page .faq-list details {border:1px solid var(--color-info-shade-30);border-radius:12px;background:var(--color-surface);padding:0 17px;transition:border-color .2s ease;}
.dz-support-page .faq-list details[open] {border-color:var(--color-info-shade-75);background:var(--color-raised);}
.dz-support-page .faq-list summary {display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer;list-style:none;padding:18px 0;color:var(--color-foreground);font-weight:700;font-size:14px;}
.dz-support-page .faq-list summary::-webkit-details-marker {display:none;}
.dz-support-page .faq-list summary span {color:var(--color-info-tint-25);font-size:21px;transition:transform .2s ease;}
.dz-support-page .faq-list details[open] summary span {transform:rotate(45deg);}
.dz-support-page .faq-list details p {color:var(--color-muted);line-height:1.85;font-size:13px;margin:0;padding:0 0 17px;}
.dz-support-page .support-email {display:flex;flex-direction:column;gap:8px;padding:19px;margin-top:22px;border:1px solid var(--color-primary-shade-75);border-radius:14px;background:linear-gradient(100deg,color-mix(in srgb, var(--color-primary-shade-75) 12.55%, transparent),var(--color-raised));text-decoration:none;}
.dz-support-page .support-email > span {color:var(--color-primary-tint-50);font-size:13px;}
.dz-support-page .support-email b {display:flex;gap:9px;align-items:center;color:var(--color-white);font-size:15px;overflow-wrap:anywhere;}
@media(max-width:900px){.dz-support-page .support-layout{grid-template-columns:1fr}.dz-support-page .dz-support-highlights{grid-template-columns:1fr 1fr}}
@media(max-width:600px){.dz-support-page .dz-support-shell{width:calc(100% - 24px);padding-top:16px}.dz-support-page .support-hero{border-radius:17px;min-height:270px;padding:24px}.dz-support-page .dz-support-highlights{grid-template-columns:1fr}.dz-support-page .support-contact,.dz-support-page .support-faq{padding:20px;border-radius:16px}}
@media(prefers-reduced-motion:reduce){.dz-support-page .faq-list *{transition:none!important}}
</style>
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
  border: 1px solid var(--color-primary-tint-25);
  border-radius: 10px;
  background: var(--color-primary);
  color: var(--color-surface);
  font-size: 14px;
  font-weight: 800;
  text-align: center;
}
.support-draft-link:hover { background: var(--color-primary-tint-75); }
.support-draft-link:focus-visible { outline: 2px solid var(--color-info-tint-50); outline-offset: 3px; }
@media (max-width: 480px) { .support-draft-link { justify-self: stretch; } }
</style>
