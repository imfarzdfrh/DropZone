import { isAdmin } from '../../utils/admin-session';
export default defineEventHandler((event) => ({ authenticated: isAdmin(event) }));
