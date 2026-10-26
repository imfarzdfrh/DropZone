// Only a verified business-managed mailbox may appear as a clickable contact.
// Unconfigured or malformed values fail closed; public config contains no secrets.
export function useSupportContact() {
  const config = useRuntimeConfig();
  const supportEmail = computed(() => {
    const value = String(config.public.supportEmail || '').trim();
    return value.length <= 254 && /^[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(value)
      ? value
      : '';
  });
  const supportAvailable = computed(() => Boolean(supportEmail.value));
  return { supportEmail, supportAvailable };
}
