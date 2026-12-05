<script setup lang="ts">
import type { ApprovalState } from '~/types/productApproval'

defineProps<{ approval: ApprovalState }>()
</script>

<template>
  <p class="dz-approval-label">
    وضعیت:
    <strong>{{ approval.status === 'approved' ? 'تأییدشده برای اطلاعات فعلی' : approval.status === 'stale' ? 'تأیید قبلی نامعتبر شده' : approval.status === 'revoked' ? 'تأیید لغوشده' : 'هنوز تأیید نشده' }}</strong>
  </p>
  <p v-if="approval.event" class="dzadmin-note">
    آخرین بررسی: {{ new Date(approval.event.created_at).toLocaleString('fa-IR') }} —
    {{ approval.event.supplier_name || 'ثبت لغو تأیید' }}
  </p>
  <div class="dz-approval-checks">
    <span :class="{ ok: approval.checks.active_product }">محصول و دسته فعال</span>
    <span :class="{ ok: approval.checks.image_saved }">عکس ثبت‌شده</span>
    <span :class="{ ok: approval.checks.specifications_present }">مشخصات درج‌شده</span>
    <span :class="{ ok: approval.checks.priced_and_available_variant }">مدل دارای قیمت و موجودی آزاد</span>
  </div>
</template>

<style scoped>
.dz-approval-label{border:1px solid var(--color-info-shade-45);border-radius:12px;background:var(--color-surface);padding:12px 16px;color:var(--color-foreground)}
.dz-approval-label strong{color:var(--color-info-tint-50)}
.dz-approval-checks{display:flex;flex-wrap:wrap;gap:10px}
.dz-approval-checks span{border-radius:12px;padding:9px 12px;border:1px solid var(--color-primary-shade-45);background:color-mix(in srgb, var(--color-primary-shade-45) 8.24%, transparent);color:var(--color-primary-tint-50);font-size:12px}
.dz-approval-checks span.ok{border-color:var(--color-info-shade-60);background:color-mix(in srgb, var(--color-success-shade-90) 13.33%, transparent);color:var(--color-success-tint-75)}
</style>
