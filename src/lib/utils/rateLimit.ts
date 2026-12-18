/**
 * Limite de requisições em memória (janela fixa). Vale por instância da
 * function, não globalmente: reduz abuso, mas não substitui uma regra no
 * Vercel Firewall.
 */
export function createRateLimiter({ limit, windowMs, maxKeys = 5000 }: { limit: number; windowMs: number; maxKeys?: number }) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return {
    allow(key: string, now = Date.now()): boolean {
      const entry = hits.get(key);
      if (entry && entry.resetAt > now) {
        entry.count += 1;
        return entry.count <= limit;
      }
      if (hits.size >= maxKeys) {
        for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
        if (hits.size >= maxKeys) hits.clear();
      }
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    },
  };
}

/** IP do visitante, conforme os headers definidos pela Vercel. */
export function getClientIp(req: { headers?: { get: (name: string) => string | null } }): string {
  return (
    req.headers?.get('x-real-ip') ||
    req.headers?.get('x-forwarded-for')?.split(',')[0].trim() ||
    'desconhecido'
  );
}
