import { validAccount, validTransaction, validDeposit } from '~/utils/storeValidation';

export type WalletStatus = 'Completed' | 'Pending' | 'Failed' | 'Refunded';
export type WalletType = 'Deposit' | 'Purchase' | 'Refund';

export interface AccountUser {
  id: string;
  username: string;
  email: string;
  avatar: string | null;
  firstName: string;
  lastName: string;
  phone: string;
  bio: string;
  walletBalance: number;
  createdAt: string;
}

export interface WalletTransaction {
  id: string;
  type: WalletType;
  description: string;
  amount: number;
  status: WalletStatus;
  date: string;
}

const accountStorageKey = 'dropzone-account-v1';
const avatarDatabaseName = 'dropzone-avatar-store';
const avatarStoreName = 'avatars';

function openAvatarDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(avatarDatabaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(avatarStoreName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function avatarTransaction<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await openAvatarDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(avatarStoreName, mode);
      const request = operation(transaction.objectStore(avatarStoreName));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () =>
        reject(transaction.error ?? new Error('Avatar storage transaction aborted.'));
    });
  } finally {
    database.close();
  }
}

async function saveAvatarBlob(id: string, blob: Blob) {
  await avatarTransaction('readwrite', (store) => store.put(blob, id));
}

export async function readAvatarBlob(id: string): Promise<Blob | null> {
  if (!import.meta.client || !('indexedDB' in window)) return null;
  const blob = await avatarTransaction('readonly', (store) => store.get(id));
  return blob instanceof Blob ? blob : null;
}

async function deleteAvatarBlob(id: string) {
  if (!import.meta.client || !('indexedDB' in window)) return;
  await avatarTransaction('readwrite', (store) => store.delete(id));
}

export function useAccount() {
  const user = useState<AccountUser | null>('dropzone-account-user', () => null);
  const transactions = useState<WalletTransaction[]>('dropzone-wallet-transactions', () => []);
  const initialized = useState('dropzone-account-initialized', () => false);
  const loading = useState('dropzone-account-loading', () => false);
  const emailVerified = useState('dropzone-customer-email-verified', () => false);
  const identityRevision = useState('dropzone-customer-identity-revision', () => 0);
  const identityChanging = useState('dropzone-customer-identity-changing', () => false);
  const config = useRuntimeConfig().public;
  const isReal = String(config.commerceCatalogEnabled) === 'true' &&
    String(config.customerAuthEnabled) === 'true';
  const api = useCommerceApi();
  interface RealIdentity {
    id: string; email: string; full_name: string; phone?: string; bio?: string;
    created_at: string; email_verified: boolean;
  }
  function applyIdentity(identity: RealIdentity) {
    const name = identity.full_name.trim();
    emailVerified.value = identity.email_verified;
    user.value = {
      id: identity.id,
      username: (identity.email.split('@')[0] || 'player').replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 20).padEnd(3, '_'),
      email: identity.email, firstName: name, lastName: '',
      phone: identity.phone || '', bio: identity.bio || '',
      avatar: null, walletBalance: 0, createdAt: identity.created_at,
    };
    transactions.value = [];
  }
  function clearIdentity() {
    user.value = null;
    transactions.value = [];
    emailVerified.value = false;
  }

  async function refreshSession() {
    if (!isReal || identityChanging.value) return;
    const version = ++identityRevision.value;
    const cart = useCommerceCart();
    try {
      const result = await api.fetch<{ data: RealIdentity }>(api.endpoint('/api/v1/customer/auth/session'));
      if (version !== identityRevision.value || identityChanging.value) return;
      cart.invalidate();
      applyIdentity(result.data);
    } catch {
      if (version !== identityRevision.value || identityChanging.value) return;
      cart.invalidate();
      clearIdentity();
    }
    await cart.refresh();
  }

  // Auth changes share a lock across every useAccount instance. Wait for the
  // old cart request (including any Set-Cookie) before changing identity.
  async function changeIdentity(action: () => Promise<void>) {
    if (identityChanging.value) throw new Error('An account change is already in progress.');
    const cart = useCommerceCart();
    identityChanging.value = true;
    identityRevision.value++;
    cart.invalidate();
    let succeeded = false;
    try {
      await cart.waitForIdle();
      await action();
      succeeded = true;
    } finally {
      cart.invalidate();
      identityChanging.value = false;
      if (succeeded) await cart.refresh();
      else await refreshSession();
    }
  }

  async function submitCredentials(mode: 'login' | 'signup', email: string, password: string, name: string) {
    if (!isReal) throw new Error('Secure customer accounts are not enabled.');
    const url = mode === 'signup' ? '/api/v1/customer/auth/signup' : '/api/v1/customer/auth/login';
    await changeIdentity(async () => {
      const result = await api.fetch<{ data: RealIdentity }>(api.endpoint(url), {
        method: 'POST',
        body: mode === 'signup' ? { email, password, name } : { email, password },
      });
      applyIdentity(result.data);
      initialized.value = true;
    });
  }

  const isAuthenticated = computed(() => user.value !== null);
  const displayName = computed(() => {
    if (!user.value) return '';
    return (
      [user.value.firstName, user.value.lastName].filter(Boolean).join(' ') || user.value.username
    );
  });
  const orderCount = computed(() => 0);
  const { favorites } = useWishlist();
  const wishlistCount = computed(() => favorites.value.length);

  onMounted(() => {
    if (initialized.value) return;
    if (isReal) {
      initialized.value = true;
      loading.value = true;
      try { localStorage.removeItem(accountStorageKey); } catch { /* Storage unavailable */ }
      void refreshSession().finally(() => { loading.value = false; });
      return;
    }
    try {
      const saved = localStorage.getItem(accountStorageKey);
      if (saved) {
        const data = JSON.parse(saved) as {
          user?: AccountUser | null;
          transactions?: WalletTransaction[];
        };
        user.value = validAccount(data.user) ? data.user! : null;
        transactions.value =
          user.value && Array.isArray(data.transactions)
            ? data.transactions
                .filter((item) => validTransaction(item) && item.id !== 'demo-refund' && item.id !== 'demo-purchase')
                .map((item) => ({
                  ...item,
                  description: item.description === 'Demo deposit request' ? 'Top-up request' : item.description,
                }))
            : [];
      }
    } catch {
      user.value = null;
      transactions.value = [];
      try {
        localStorage.removeItem(accountStorageKey);
      } catch {
        /* Storage unavailable. */
      }
    }
    initialized.value = true;
    const scope = effectScope(true);
    scope.run(() =>
      watch(
        [user, transactions],
        ([nextUser, nextTransactions]) => {
          try {
            localStorage.setItem(
              accountStorageKey,
              JSON.stringify({ user: nextUser, transactions: nextTransactions }),
            );
          } catch {
            /* Storage may be full or unavailable. */
          }
        },
        { deep: true, flush: 'sync' },
      ),
    );
    useNuxtApp().vueApp.onUnmount(() => scope.stop());
  });

  function startDemoSession(email: string, username?: string) {
    if (isReal) throw new Error('Demo sessions cannot authenticate real accounts.');
    const normalizedEmail = email.trim().toLowerCase();
    const suggestedName = username?.trim() || normalizedEmail.split('@')[0] || 'player';
    const now = new Date().toISOString();
    user.value = {
      id: `demo-${Date.now()}`,
      username: suggestedName
        .replace(/[^a-zA-Z0-9_]/g, '_')
        .slice(0, 20)
        .padEnd(3, '_'),
      email: normalizedEmail,
      avatar: null,
      firstName: username?.trim() ?? '',
      lastName: '',
      phone: '',
      bio: '',
      walletBalance: 125.5,
      createdAt: now,
    };
    transactions.value = [];
  }

  function updateProfile(
    profile: Pick<AccountUser, 'username' | 'firstName' | 'lastName' | 'email' | 'phone' | 'bio'>,
  ) {
    if (isReal) throw new Error('Profile editing is not yet connected to secure server storage.');
    if (!user.value) throw new Error('Sign in before editing your profile.');
    if (
      !/^[a-zA-Z0-9_]{3,20}$/.test(profile.username) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email.trim())
    )
      throw new Error('Enter a valid username and email address.');
    user.value = { ...user.value, ...profile, email: profile.email.trim().toLowerCase() };
  }

  async function updateRealProfile(profile: { full_name: string; phone: string; bio: string }) {
    if (!isReal || !user.value || identityChanging.value) throw new Error('Secure sign-in required.');
    const version = identityRevision.value;
    const ownerId = user.value.id;
    const result = await api.fetch<{ data: RealIdentity }>(api.endpoint('/api/v1/customer/profile'), {
      method: 'PATCH',
      body: profile,
    });
    if (version !== identityRevision.value || identityChanging.value ||
        user.value?.id !== ownerId || result.data.id !== ownerId) {
      throw new Error('Your session changed. Please reload and try again.');
    }
    applyIdentity(result.data);
  }

  async function uploadAvatar(file: File): Promise<string> {
    if (isReal) throw new Error('Avatar upload is not yet available for real accounts.');
    const ownerId = user.value?.id;
    if (!ownerId) throw new Error('Sign in before uploading an avatar.');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      throw new Error('Choose a JPG, PNG, or WebP image.');
    }
    if (file.size > 5 * 1024 * 1024) throw new Error('Image must be 5 MB or smaller.');
    const dimensions = await new Promise<{ width: number; height: number }>((resolve, reject) => {
      const image = new Image();
      const source = URL.createObjectURL(file);
      image.onload = () => {
        resolve({ width: image.naturalWidth, height: image.naturalHeight });
        URL.revokeObjectURL(source);
      };
      image.onerror = () => {
        URL.revokeObjectURL(source);
        reject(new Error('This image could not be opened.'));
      };
      image.src = source;
    });
    if (
      dimensions.width < 64 ||
      dimensions.height < 64 ||
      dimensions.width > 4096 ||
      dimensions.height > 4096
    ) {
      throw new Error('Image dimensions must be between 64 px and 4096 px.');
    }
    const id = `avatar-${crypto.randomUUID()}`;
    await saveAvatarBlob(id, file);
    if (user.value?.id !== ownerId) {
      await deleteAvatarBlob(id);
      throw new Error('Your session changed. Please try again.');
    }
    const oldAvatar = user.value.avatar;
    user.value = { ...user.value, avatar: id };
    if (oldAvatar) await deleteAvatarBlob(oldAvatar).catch(() => {});
    return id;
  }

  async function removeAvatar() {
    if (isReal) throw new Error('Avatar updates are unavailable for real accounts.');
    const ownerId = user.value?.id;
    const oldAvatar = user.value?.avatar;
    if (oldAvatar) await deleteAvatarBlob(oldAvatar);
    if (user.value?.id === ownerId && user.value && user.value.avatar === oldAvatar)
      user.value = { ...user.value, avatar: null };
  }

  function requestDeposit(amount: number) {
    if (isReal) return false;
    if (!user.value || !validDeposit(amount)) return false;
    transactions.value = [
      {
        id: `request-${crypto.randomUUID()}`,
        type: 'Deposit',
        description: 'Top-up request',
        amount,
        status: 'Pending',
        date: new Date().toISOString(),
      },
      ...transactions.value,
    ];
    return true;
  }

  async function sendVerification() {
    if (!isReal || !user.value) throw new Error('Real sign-in required');
    await api.fetch(api.endpoint('/api/v1/customer/auth/verify/request'), { method: 'POST' });
  }
  async function signOut() {
    if (isReal) {
      await changeIdentity(async () => {
        await api.fetch(api.endpoint('/api/v1/customer/auth/logout'), { method: 'POST' });
        clearIdentity();
      });
    } else {
      clearIdentity();
    }
  }

  return {
    user,
    transactions,
    isAuthenticated,
    isReal,
    emailVerified,
    sendVerification,
    initialized,
    loading,
    refreshSession,
    submitCredentials,
    displayName,
    orderCount,
    wishlistCount,
    startDemoSession,
    updateProfile,
    updateRealProfile,
    uploadAvatar,
    removeAvatar,
    requestDeposit,
    signOut,
  };
}
