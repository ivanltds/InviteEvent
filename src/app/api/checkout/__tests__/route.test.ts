// Testes da correção de 20/09/2026 (docs/analise/01-seguranca.md;
// docs/analise/03-testes.md, TST-02): antes desta correção, a rota de
// checkout ativava a licença do evento de graça, sem pagamento nenhum,
// sempre que MERCADOPAGO_ACCESS_TOKEN não estivesse configurada — exatamente o
// estado da Vercel de produção. Estes testes travam esse comportamento.

jest.mock('next/server', () => ({
  NextResponse: {
    json: jest.fn((body, init) => ({
      status: init?.status || 200,
      json: async () => body,
    })),
  },
}));

jest.mock('next/headers', () => ({
  cookies: jest.fn(),
}));

jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(),
}));

jest.mock('@/lib/payments/mercadoPago', () => ({ criarCheckoutAtivacao: jest.fn() }));

import { cookies } from 'next/headers';
import { createClient } from '@supabase/supabase-js';
import { criarCheckoutAtivacao } from '@/lib/payments/mercadoPago';
import { POST } from '../route';

const mockGetUser = jest.fn();
const mockRpc = jest.fn();
const mockFrom = jest.fn();
const mockCriar = criarCheckoutAtivacao as jest.Mock;

const AUTHENTICATED_USER = { id: 'user-1', email: 'noivo@example.com' };

function mockAuthenticatedRequest() {
  (cookies as jest.Mock).mockResolvedValue({
    get: (name: string) => (name === 'sb-access-token' ? { value: 'valid-token' } : undefined),
  });
  mockGetUser.mockResolvedValue({ data: { user: AUTHENTICATED_USER } });
}

function makeRequest(body: any) {
  return { json: async () => body } as Request;
}

describe('POST /api/checkout', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...originalEnv };
    delete process.env.MERCADOPAGO_ACCESS_TOKEN;
    delete process.env.ALLOW_MOCK_CHECKOUT;
    (process.env as any).NODE_ENV = 'production';

    (createClient as jest.Mock).mockReturnValue({
      auth: { getUser: mockGetUser },
      rpc: mockRpc,
      from: mockFrom,
    });
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('recusa (401) quando não há sessão', async () => {
    (cookies as jest.Mock).mockResolvedValue({ get: () => undefined });

    const res: any = await POST(makeRequest({ eventoId: 'evt-1' }));

    expect(res.status).toBe(401);
    expect(mockCriar).not.toHaveBeenCalled();
  });

  it('recusa (403) quando o usuário não é organizador do evento', async () => {
    mockAuthenticatedRequest();
    mockRpc.mockResolvedValue({ data: false });

    const res: any = await POST(makeRequest({ eventoId: 'evento-de-outro-casal' }));

    expect(res.status).toBe(403);
    expect(mockCriar).not.toHaveBeenCalled();
  });

  it('NUNCA ativa o evento de graça quando MERCADOPAGO_ACCESS_TOKEN está ausente em produção (regressão do bug crítico)', async () => {
    mockAuthenticatedRequest();
    mockRpc.mockResolvedValue({ data: true });
    // MERCADOPAGO_ACCESS_TOKEN ausente e NODE_ENV=production (cenário real da Vercel hoje)

    const res: any = await POST(makeRequest({ eventoId: 'evt-1' }));
    const data = await res.json();

    expect(res.status).toBe(503);
    expect(mockFrom).not.toHaveBeenCalledWith('eventos');
    expect(data.url).toBeUndefined();
  });

  it('não ativa de graça mesmo com ALLOW_MOCK_CHECKOUT=true, se estiver em produção', async () => {
    mockAuthenticatedRequest();
    mockRpc.mockResolvedValue({ data: true });
    process.env.ALLOW_MOCK_CHECKOUT = 'true';
    (process.env as any).NODE_ENV = 'production';

    const res: any = await POST(makeRequest({ eventoId: 'evt-1' }));

    expect(res.status).toBe(503);
    expect(mockFrom).not.toHaveBeenCalledWith('eventos');
  });

  it('permite o modo mock apenas fora de produção com a flag explícita', async () => {
    mockAuthenticatedRequest();
    mockRpc.mockResolvedValue({ data: true });
    (process.env as any).NODE_ENV = 'development';
    process.env.ALLOW_MOCK_CHECKOUT = 'true';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role';
    const mockUpdate = jest.fn(() => ({ eq: jest.fn().mockResolvedValue({ data: null, error: null }) }));
    mockFrom.mockReturnValue({ update: mockUpdate });

    const res: any = await POST(makeRequest({ eventoId: 'evt-1' }));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.url).toContain('mock=true');
  });

  function mockEvento(is_active: boolean) {
    mockFrom.mockReturnValue({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { is_active } }) }) }),
    });
  }

  it('devolve a URL do Mercado Pago quando o token está configurado', async () => {
    mockAuthenticatedRequest();
    mockRpc.mockResolvedValue({ data: true });
    mockEvento(false);
    process.env.MERCADOPAGO_ACCESS_TOKEN = 'TEST-token';
    mockCriar.mockResolvedValue('https://www.mercadopago.com.br/checkout/1');

    const res: any = await POST(makeRequest({ eventoId: 'evt-1' }));

    expect(res.status).toBe(200);
    expect((await res.json()).url).toBe('https://www.mercadopago.com.br/checkout/1');
    expect(mockCriar).toHaveBeenCalledWith(expect.objectContaining({ eventoId: 'evt-1', email: 'noivo@example.com' }));
  });

  it('não cobra de novo por evento já ativo', async () => {
    mockAuthenticatedRequest();
    mockRpc.mockResolvedValue({ data: true });
    mockEvento(true);
    process.env.MERCADOPAGO_ACCESS_TOKEN = 'TEST-token';

    const res: any = await POST(makeRequest({ eventoId: 'evt-1' }));

    expect(res.status).toBe(409);
    expect(mockCriar).not.toHaveBeenCalled();
  });
});
