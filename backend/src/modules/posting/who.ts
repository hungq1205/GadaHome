// Who is asking. Posting knows a user only through this, so Accounts can replace it without changing the rest.
import type { FastifyRequest } from 'fastify';

export interface Account { id: string; name: string }
export type Who = (request: FastifyRequest) => Account | null;

export const noOne: Who = () => null;

const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]']);
const hostOf = (url: string) => { try { return new URL(url).hostname; } catch { return ''; } };

/**
 * Until Accounts exists: one test user, for this computer only. The request must come from this computer, be addressed to it
 * by a local name, and come from no page or one of the site's own, so another website open in the browser cannot post.
 */
export const localTestUser = (origins: string[]): Who => request => {
  const from = request.headers.origin, local = /^(::1|127\.|::ffff:127\.)/.test(request.ip);
  const ours = !from || origins.includes(from) || from === `${request.protocol}://${request.headers.host}`;
  return local && ours && LOCAL.has(hostOf(`http://${request.headers.host}`)) ? { id: 'test', name: 'Người dùng thử' } : null;
};
