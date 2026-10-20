import { assertSameOrigin, clearAdminSession } from '../../utils/admin-session';
export default defineEventHandler((event) => { assertSameOrigin(event); clearAdminSession(event); return {ok:true}; });
