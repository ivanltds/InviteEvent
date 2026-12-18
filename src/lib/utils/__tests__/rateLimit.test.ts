import { createRateLimiter, getClientIp } from '../rateLimit';

describe('createRateLimiter', () => {
  it('bloqueia acima do limite, separa chaves e libera na janela seguinte', () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000 });
    expect(limiter.allow('a', 0)).toBe(true);
    expect(limiter.allow('a', 10)).toBe(true);
    expect(limiter.allow('a', 20)).toBe(false);
    expect(limiter.allow('b', 20)).toBe(true);
    expect(limiter.allow('a', 1000)).toBe(true);
  });
});

describe('getClientIp', () => {
  it('usa o primeiro IP do x-forwarded-for quando não há x-real-ip', () => {
    const headers = { get: (n: string) => (n === 'x-forwarded-for' ? '1.2.3.4, 5.6.7.8' : null) };
    expect(getClientIp({ headers })).toBe('1.2.3.4');
    expect(getClientIp({})).toBe('desconhecido');
  });
});
