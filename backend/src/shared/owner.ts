// The owner's token: one check for every address only the owner may use.
import { createHash, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { createLimiter } from './limit.ts';

export const TOKEN_LENGTH = 16;
const WRONG_TOKENS = { minute: 10, day: 100 };
const digest = (s: string) => createHash('sha256').update(s).digest();
type Guard = (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
const limiters = new WeakMap<FastifyInstance, ReturnType<typeof createLimiter>>();   // one count of wrong tries for a server, whoever asks

/** What to run before an owner's request. Null without a long enough token: then the addresses must not exist. */
export function ownerOnly(app: FastifyInstance, token?: string): Guard | null {
  if (!token || token.length < TOKEN_LENGTH) return null;
  const wanted = digest(token), wrong = limiters.get(app) ?? createLimiter();
  limiters.set(app, wrong);
  return async (request, reply) => {
    reply.header('cache-control', 'no-store');
    const refuse = (wait: number) => reply.code(429).header('retry-after', wait).send({ error: 'too_many_requests' });
    const blocked = wrong.waiting(request.ip, WRONG_TOKENS);
    if (blocked) return refuse(blocked);                    // before comparing, or guessing would go on
    if (timingSafeEqual(digest(request.headers.authorization?.replace(/^Bearer /, '') ?? ''), wanted)) return;
    const wait = wrong(request.ip, WRONG_TOKENS);
    return wait ? refuse(wait) : reply.code(401).send({ error: 'wrong_token' });
  };
}
