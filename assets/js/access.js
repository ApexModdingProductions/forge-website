// What the logged-in person may do in the open server (from Forge's role groups).
import { state } from './api.js';
export const canDo = (cap) => { const c = state.meta?.me?.access?.can; return !c || !cap || Boolean(c[cap]); };
