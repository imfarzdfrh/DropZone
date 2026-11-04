# DropZone — testing Resend email on localhost (development only)

The production mail origin remains HTTPS-only. The mail helper permits an HTTP origin **only if** `NODE_ENV=development` and the hostname is exactly `localhost`, `127.0.0.1` or `[::1]`.

## Local settings

Keep the Resend API key in your untracked local `.env`, never in a commit, message, screenshot or browser-side `NUXT_PUBLIC_*` variable:

```dotenv
NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED=true
NUXT_PUBLIC_CUSTOMER_AUTH_ENABLED=true
DROPZONE_RESEND_API_KEY=re_REPLACE_WITH_YOUR_OWN_SECRET
DROPZONE_MAIL_FROM=onboarding@resend.dev
DROPZONE_ACCOUNT_ORIGIN=http://localhost:3002
```

The origin **must exactly match** the Nuxt development server URL visible in the terminal. If port 3000 is available, change the origin to `http://localhost:3000`. Restart Nuxt after changes. Do not enable this HTTP origin in production.

Resend's `onboarding@resend.dev` test sender may send only to authorized test recipient addresses associated with your Resend account; it cannot be used for unrestricted customer emails. Do not configure a made-up or unverified sending domain.

## Manual acceptance

1. Start Nuxt with the development database (schema migrations 001–007 installed). Log in as a test customer whose email is an allowed Resend test recipient.
2. From account settings request email verification; check that the email arrives and that the link points at your current local port, with a one-time token in the fragment.
3. Open the link **in the same browser and local host name as the account session**. Confirm email status changes to verified; reusing the link must fail.
4. Request a password reset for the same allowed recipient. Complete the reset using a new secure password; previous sessions must be revoked and old password must no longer log in.
5. Check rate limits on repeated requests. Do not paste URLs containing tokens into chat, CI logs or GitHub issues.
6. Confirm sending fails closed when the API key or sender is missing, and that **production** refuses any HTTP origin.

Run `npm test`, `npm run typecheck`, and `npm run build` before merging. No real checkout/payment is enabled by this change.

For public sending: register your own domain, verify the required DNS records in Resend, switch `DROPZONE_MAIL_FROM` to a verified sender, set `DROPZONE_ACCOUNT_ORIGIN` to the public HTTPS URL, and test end-to-end again.
