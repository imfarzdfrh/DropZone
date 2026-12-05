<script setup lang="ts">
const { t, date, locale } = useLocale();
const account = useAccount();
const user = computed(() => account.user.value);
const fileInput = ref<{ click: () => void; clear: () => void } | null>(null);
const selectedFile = ref<File | null>(null);
const preview = ref('');
const removeCurrentAvatar = ref(false);
const successMessage = ref('');
const errorMessage = ref('');
const saving = ref(false);
const realFields = reactive({ fullName: '', phone: '', bio: '' });
const fields = reactive({
  username: '',
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  bio: '',
});

watch(
  user,
  (value) => {
    if (!value) return;
    Object.assign(realFields, {
      fullName: [value.firstName, value.lastName].filter(Boolean).join(' '),
      phone: value.phone,
      bio: value.bio,
    });
    Object.assign(fields, {
      username: value.username,
      firstName: value.firstName,
      lastName: value.lastName,
      email: value.email,
      phone: value.phone,
      bio: value.bio,
    });
  },
  { immediate: true },
);

async function saveRealProfile() {
  if (saving.value || !account.isReal) return;
  successMessage.value = '';
  errorMessage.value = '';
  const fullName = realFields.fullName.trim().replace(/ +/g, ' ');
  const phone = realFields.phone.trim();
  const bio = realFields.bio.trim();
  if (fullName.length < 2 || fullName.length > 80) {
    errorMessage.value = locale.value === 'fa'
      ? 'نام نمایشی باید بین ۲ تا ۸۰ کاراکتر باشد.'
      : 'Your display name must contain 2–80 characters.';
    return;
  }
  if (phone && !/^\+?[0-9]{7,15}$/.test(phone)) {
    errorMessage.value = locale.value === 'fa'
      ? 'شماره تماس را با ۷ تا ۱۵ رقم انگلیسی و در صورت نیاز + وارد کن.'
      : 'Enter 7–15 digits for the phone number, optionally starting with +.';
    return;
  }
  if (bio.length > 240) {
    errorMessage.value = locale.value === 'fa'
      ? 'توضیحات نباید بیشتر از ۲۴۰ کاراکتر باشد.'
      : 'About me must be 240 characters or fewer.';
    return;
  }
  saving.value = true;
  try {
    await account.updateRealProfile({ full_name: fullName, phone, bio });
    successMessage.value = locale.value === 'fa'
      ? 'تغییرات پروفایل در حساب شما ذخیره شد.'
      : 'Your profile was saved to your account.';
  } catch (error: unknown) {
    const status = (error as { statusCode?: number; status?: number })?.statusCode
      ?? (error as { status?: number })?.status;
    errorMessage.value = status === 409
      ? (locale.value === 'fa' ? 'این شماره قبلاً برای حساب دیگری ثبت شده است.' : 'This phone number is already used by another account.')
      : status === 401
        ? (locale.value === 'fa' ? 'نشست شما منقضی شده؛ دوباره وارد شو.' : 'Your session has expired. Please sign in again.')
        : status === 400
          ? (locale.value === 'fa' ? 'اطلاعات واردشده معتبر نیست.' : 'Please check your profile details.')
          : (locale.value === 'fa' ? 'ذخیره اطلاعات انجام نشد. دوباره تلاش کن.' : 'Could not save changes. Please try again.');
  } finally {
    saving.value = false;
  }
}

function selectAvatar(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  successMessage.value = '';
  errorMessage.value = '';
  if (!file) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    errorMessage.value = 'Choose a JPG, PNG, or WebP image.';
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    errorMessage.value = 'Image must be 5 MB or smaller.';
    return;
  }
  if (preview.value) URL.revokeObjectURL(preview.value);
  selectedFile.value = file;
  preview.value = URL.createObjectURL(file);
  removeCurrentAvatar.value = false;
}

function clearAvatarSelection() {
  selectedFile.value = null;
  if (preview.value) URL.revokeObjectURL(preview.value);
  preview.value = '';
  fileInput.value?.clear();
  removeCurrentAvatar.value = true;
}

async function saveProfile() {
  successMessage.value = '';
  errorMessage.value = '';
  if (account.isReal) {
    errorMessage.value = 'Profile changes are not yet available for secure customer accounts.';
    return;
  }
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(fields.username)) {
    errorMessage.value = 'Username must be 3–20 characters using letters, numbers, or underscores.';
    return;
  }
  if (saving.value) return;
  const profile = { ...fields };
  const ownerId = user.value?.id;
  saving.value = true;
  try {
    if (selectedFile.value) await account.uploadAvatar(selectedFile.value);
    else if (removeCurrentAvatar.value) await account.removeAvatar();
    if (user.value?.id !== ownerId) throw new Error('Your session changed. Please try again.');
    account.updateProfile(profile);
    successMessage.value = 'Profile updated successfully.';
    selectedFile.value = null;
    removeCurrentAvatar.value = false;
    if (preview.value) URL.revokeObjectURL(preview.value);
    preview.value = '';
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Unable to save your profile.';
  } finally {
    saving.value = false;
  }
}

onBeforeUnmount(() => {
  if (preview.value) URL.revokeObjectURL(preview.value);
});
useSeoMeta({
  title: () => t('Edit profile | Dropzone'),
  description: () => t('View and manage your Dropzone player profile.'),
  robots: 'noindex,nofollow',
});
</script>

<template>
  <AccountShell class="account-profile-page">
    <Card as="section" class="account-panel profile-edit-panel">
      <CardHeader class="account-section-heading">
        <div>
          <span class="account-overline">{{ t('YOUR PLAYER CARD') }}</span>
          <h2>{{ account.isReal ? (locale === 'fa' ? 'ویرایش اطلاعات حساب' : 'Edit account details') : t('Edit profile') }}</h2>
          <CardDescription>{{ account.isReal
            ? (locale === 'fa' ? 'اطلاعات شخصی‌ات را با ذخیره‌سازی امن در حساب کاربری مدیریت کن.' : 'Update the details saved to your secure customer account.')
            : t('Keep your player details current.') }}</CardDescription>
        </div>
      </CardHeader>
      <form v-if="!account.isReal" class="profile-edit-form" @submit.prevent="saveProfile">
        <div class="profile-avatar-editor">
          <div class="profile-avatar-preview">
            <img v-if="preview" :src="preview" :alt="t('Preview of selected avatar')" >
            <UserAvatar
              v-else
              :avatar="removeCurrentAvatar ? null : (user?.avatar ?? null)"
              :name="fields.firstName || fields.username || 'Player'"
              size="xl"
            />
          </div>
          <div>
            <strong>{{ t('Profile picture') }}</strong>
            <p>{{ t('JPG, PNG, or WebP · up to 5 MB · 64–4096 px') }}</p>
            <div class="avatar-edit-actions">
              <Button
                variant="secondary"
                size="sm"
                type="button"
                class="account-small-button"
                @click="fileInput?.click()"
              >
                {{ t('Choose image') }}</Button
              ><Button
                v-if="user?.avatar || preview"
                variant="danger"
                size="sm"
                type="button"
                class="account-text-button"
                @click="clearAvatarSelection"
              >
                {{ t('Remove') }}
              </Button>
            </div>
          </div>
          <Input
            ref="fileInput"
            class="sr-only"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            @change="selectAvatar"
          />
        </div>
        <div class="profile-form-grid">
          <FormField class="account-field account-field-wide" label="Username" input-id="profile-1"
            ><Input
              id="profile-1"
              v-model.trim="fields.username"
              autocomplete="username"
              required
              minlength="3"
              maxlength="20"
          /></FormField>
          <FormField class="account-field" label="First name" input-id="profile-2"
            ><Input id="profile-2" v-model.trim="fields.firstName" autocomplete="given-name"
          /></FormField>
          <FormField class="account-field" label="Last name" input-id="profile-3"
            ><Input id="profile-3" v-model.trim="fields.lastName" autocomplete="family-name"
          /></FormField>
          <FormField
            class="account-field account-field-wide"
            label="Email address"
            input-id="profile-4"
            ><Input
              id="profile-4"
              v-model.trim="fields.email"
              type="email"
              autocomplete="email"
              required
          /></FormField>
          <FormField class="account-field" label="Phone number" input-id="profile-5"
            ><Input id="profile-5" v-model.trim="fields.phone" type="tel" autocomplete="tel"
          /></FormField>
          <FormField class="account-field account-field-wide" label="About me" input-id="profile-6"
            ><Textarea
              id="profile-6"
              v-model.trim="fields.bio"
              maxlength="240"
              :rows="3"
              placeholder="What do you play? What is your main?"
            />
          </FormField>
        </div>
        <p v-if="successMessage" class="account-form-message account-success" role="status">
          {{ t(successMessage) }}
        </p>
        <p v-if="errorMessage" class="account-form-message account-error" role="alert">
          {{ t(errorMessage) }}
        </p>
        <CardFooter class="profile-form-footer">
          <span
            >{{ t('Account created') }} {{ user ? date(user.createdAt) : '' }}</span
          ><Button type="submit" :loading="saving"
            >{{ t('Save changes') }} <StoreIcon name="arrow" :size="18" /></Button
          >
        </CardFooter>
      </form>
      <form v-else class="profile-edit-form" @submit.prevent="saveRealProfile">
        <div class="profile-account-identity">
          <div class="profile-avatar-preview">
            <UserAvatar
              :avatar="user?.avatar ?? null"
              :name="account.displayName.value || user?.username || 'Player'"
              size="xl"
            />
          </div>
          <div>
            <strong>{{ account.displayName.value || user?.username || (locale === 'fa' ? 'حساب کاربری' : 'Player account') }}</strong>
            <p>{{ locale === 'fa' ? 'کارت بازیکن شما در دراپ‌زون' : 'Your DropZone player identity' }}</p>
          </div>
        </div>
        <p class="account-demo-disclaimer" role="note">
          {{ locale === 'fa'
            ? 'نام، تلفن و توضیحات در سرور ذخیره می‌شوند. تغییر ایمیل نیازمند تأیید مالکیت است و آپلود تصویر حساب واقعی هنوز فعال نشده است.'
            : 'Name, phone and bio are saved on the server. Email changes need verification, and secure avatar uploads are not available yet.' }}
        </p>
        <div class="profile-form-grid">
          <FormField
            class="account-field account-field-wide"
            :label="locale === 'fa' ? 'نام نمایشی' : 'Display name'" input-id="real-profile-name">
            <Input
              id="real-profile-name" v-model.trim="realFields.fullName"
              autocomplete="name" required minlength="2" maxlength="80" />
          </FormField>
          <FormField
            class="account-field account-field-wide"
            :label="locale === 'fa' ? 'ایمیل (غیرقابل ویرایش)' : 'Email (read only)'" input-id="real-profile-email">
            <Input
              id="real-profile-email" :model-value="user?.email || ''"
              type="email" autocomplete="email" readonly />
          </FormField>
          <FormField
            class="account-field account-field-wide"
            :label="locale === 'fa' ? 'شماره تماس (اختیاری)' : 'Phone number (optional)'" input-id="real-profile-phone">
            <Input
              id="real-profile-phone" v-model.trim="realFields.phone"
              type="tel" autocomplete="tel" inputmode="tel" maxlength="16"
              :placeholder="locale === 'fa' ? 'مثال: +989121234567' : 'e.g. +989121234567'" />
          </FormField>
          <FormField
            class="account-field account-field-wide"
            :label="locale === 'fa' ? 'درباره من (اختیاری)' : 'About me (optional)'" input-id="real-profile-bio">
            <Textarea
              id="real-profile-bio" v-model.trim="realFields.bio"
              maxlength="240" :rows="3"
              :placeholder="locale === 'fa' ? 'توضیح کوتاهی درباره خودت بنویس' : 'A little about you'" />
          </FormField>
        </div>
        <dl class="dz-dash-details">
          <div><dt>{{ locale === 'fa' ? 'نام کاربری' : 'Username' }}</dt><dd dir="ltr">@{{ user?.username }}</dd></div>
          <div><dt>{{ locale === 'fa' ? 'وضعیت ایمیل' : 'Email status' }}</dt><dd>{{ account.emailVerified.value ? (locale === 'fa' ? 'تأییدشده' : 'Verified') : (locale === 'fa' ? 'تأییدنشده' : 'Unverified') }}</dd></div>
        </dl>
        <p v-if="successMessage" class="account-form-message account-success" role="status">{{ successMessage }}</p>
        <p v-if="errorMessage" class="account-form-message account-error" role="alert">{{ errorMessage }}</p>
        <CardFooter class="profile-form-footer">
          <span>{{ locale === 'fa' ? 'عضویت از' : 'Member since' }} {{ user ? date(user.createdAt) : '' }}</span>
          <Button type="submit" :loading="saving" :disabled="saving">
            {{ saving ? (locale === 'fa' ? 'در حال ذخیره…' : 'Saving…') : (locale === 'fa' ? 'ذخیره تغییرات' : 'Save changes') }}
            <StoreIcon name="arrow" :size="18" />
          </Button>
        </CardFooter>
      </form>
    </Card>
  </AccountShell>
</template>
