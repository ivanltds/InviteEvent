import { createHmac } from 'node:crypto';

const mockSelect = jest.fn();
const mockEq = jest.fn(() => ({ select: mockSelect }));
const mockUpdate = jest.fn(() => ({ eq: mockEq }));
const mockTaxa = jest.fn();
jest.mock('@/lib/supabase-server', () => ({
  getSupabaseAdminClient: () => ({
    from: () => ({ update: mockUpdate, select: () => ({ eq: () => ({ single: mockTaxa }) }) }),
  }),
}));

import { assinaturaValida, criarCheckoutAtivacao, processarPagamentoAtivacao } from '../mercadoPago';

// jsdom não implementa AbortSignal.timeout.
AbortSignal.timeout ??= () => new AbortController().signal;

const mockFetch = jest.fn();
const originalFetch = global.fetch;
const aprovado = {
  id: 123,
  status: 'approved',
  currency_id: 'BRL',
  transaction_amount: 29.99,
  external_reference: 'ativacao:evt-1',
  metadata: { valor_taxa: 29.99 },
};
const respondeCom = (body: unknown) => mockFetch.mockResolvedValue({ ok: true, status: 200, json: async () => body });

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  global.fetch = mockFetch as unknown as typeof fetch;
  process.env.MERCADOPAGO_ACCESS_TOKEN = 'TEST-token';
  mockSelect.mockResolvedValue({ data: [{ id: 'evt-1' }], error: null });
  mockTaxa.mockResolvedValue({ data: { taxa_ativacao: 1 }, error: null });
});
afterAll(() => {
  global.fetch = originalFetch;
  delete process.env.MERCADOPAGO_ACCESS_TOKEN;
});

describe('criarCheckoutAtivacao', () => {
  it('cobra a taxa configurada por PIX ou cartão, sem boleto', async () => {
    respondeCom({ init_point: 'https://mp/checkout' });
    expect(await criarCheckoutAtivacao({ eventoId: 'evt-1', baseUrl: 'https://site.com' })).toBe('https://mp/checkout');

    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.items[0]).toMatchObject({ unit_price: 1, quantity: 1, currency_id: 'BRL' });
    expect(body.metadata).toEqual({ valor_taxa: 1 });
    expect(body.external_reference).toBe('ativacao:evt-1');
    expect(body.payment_methods.excluded_payment_types).toEqual([{ id: 'ticket' }, { id: 'atm' }]);
    expect(body.notification_url).toContain('https://site.com/api/webhooks/mercadopago');
  });

  it.each([
    ['erro no banco', { data: null, error: { message: 'x' } }],
    ['valor zerado', { data: { taxa_ativacao: 0 }, error: null }],
  ])('não cobra sem taxa válida: %s', async (_nome, resposta) => {
    mockTaxa.mockResolvedValue(resposta);
    await expect(criarCheckoutAtivacao({ eventoId: 'evt-1', baseUrl: 'https://site.com' })).rejects.toThrow('indisponível');
    expect(mockFetch).not.toHaveBeenCalled();
  });
});

describe('processarPagamentoAtivacao', () => {
  it('ativa o evento quando o pagamento foi aprovado', async () => {
    respondeCom(aprovado);
    expect(await processarPagamentoAtivacao('123')).toBe('ativado');
    expect(mockUpdate).toHaveBeenCalledWith({ is_active: true, payment_status: 'paid' });
    expect(mockEq).toHaveBeenCalledWith('id', 'evt-1');
  });

  it.each([
    ['pendente', { status: 'pending' }],
    ['valor menor', { transaction_amount: 0.5 }],
    ['sem valor registrado na criação', { metadata: {} }],
    ['outra moeda', { currency_id: 'ARS' }],
    ['outra cobrança da conta', { external_reference: 'outra-coisa' }],
    ['sem referência', { external_reference: null }],
  ])('não ativa: %s', async (_nome, mudanca) => {
    respondeCom({ ...aprovado, ...mudanca });
    expect(await processarPagamentoAtivacao('123')).toBe('ignorado');
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('ignora ID não numérico sem chamar a API', async () => {
    expect(await processarPagamentoAtivacao('../users/me')).toBe('ignorado');
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('lança erro se o banco falhar, para o Mercado Pago reenviar', async () => {
    respondeCom(aprovado);
    mockSelect.mockResolvedValue({ data: null, error: { message: 'x' } });
    await expect(processarPagamentoAtivacao('123')).rejects.toThrow('Falha ao ativar');
  });
});

describe('assinaturaValida', () => {
  const v1 = createHmac('sha256', 's3').update('id:123;request-id:req-1;ts:1700;').digest('hex');
  const base = { signature: `ts=1700,v1=${v1}`, requestId: 'req-1', dataId: '123', secret: 's3' };

  it('aceita a assinatura correta', () => expect(assinaturaValida(base)).toBe(true));
  it.each([
    ['outro ID', { dataId: '999' }],
    ['outro segredo', { secret: 'x' }],
    ['header ausente', { signature: null }],
    ['header malformado', { signature: 'abc' }],
  ])('recusa: %s', (_nome, mudanca) => expect(assinaturaValida({ ...base, ...mudanca })).toBe(false));
});
