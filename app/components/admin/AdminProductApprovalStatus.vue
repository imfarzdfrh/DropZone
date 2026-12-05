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
.dz-approval-label{border:1px solid #486078;border-radius:12px;background:#182438;padding:12px 16px;color:#dae3ed}
.dz-approval-label strong{color:#93e9d9}
.dz-approval-checks{display:flex;flex-wrap:wrap;gap:10px}
.dz-approval-checks span{border-radius:12px;padding:9px 12px;border:1px solid #7e553d;background:#8c482015;color:#ecb9a2;font-size:12px}
.dz-approval-checks span.ok{border-color:#438b7e;background:#3f9c8422;color:#91e7cc}
</style>
