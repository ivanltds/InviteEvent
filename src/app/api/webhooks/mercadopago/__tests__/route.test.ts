import { POST } from '../route';
import { assinaturaValida, processarPagamentoAtivacao } from '@/lib/payments/mercadoPago';

jest.mock('next/server', () => ({
  NextResponse: { json: jest.fn((data, init) => ({ data, status: init?.status || 200 })) },
}));
jest.mock('@/lib/payments/mercadoPago', () => ({ assinaturaValida: jest.fn(), processarPagamentoAtivacao: jest.fn() }));

const enviar = (qs: string) => POST({
    url: `https://site.com/api/webhooks/mercadopago?${qs}`,
    headers: { get: () => null },
  } as unknown as Request);

describe('POST /api/webhooks/mercadopago', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    process.env.MERCADOPAGO_WEBHOOK_SECRET = 's3';
    (assinaturaValida as jest.Mock).mockReturnValue(true);
  });
  afterAll(() => {
    delete process.env.MERCADOPAGO_WEBHOOK_SECRET;
  });

  it('processa pagamento com assinatura válida', async () => {
    expect((await enviar('data.id=123&type=payment')).status).toBe(200);
    expect(processarPagamentoAtivacao).toHaveBeenCalledWith('123');
  });

  it('recusa assinatura inválida', async () => {
    (assinaturaValida as jest.Mock).mockReturnValue(false);
    expect((await enviar('data.id=123&type=payment')).status).toBe(401);
    expect(processarPagamentoAtivacao).not.toHaveBeenCalled();
  });

  it('pede reenvio (500) em falha temporária e ignora outros tipos', async () => {
    expect((await enviar('data.id=9&type=merchant_order')).status).toBe(200);
    expect(processarPagamentoAtivacao).not.toHaveBeenCalled();
    (processarPagamentoAtivacao as jest.Mock).mockRejectedValueOnce(new Error('x'));
    expect((await enviar('data.id=123&type=payment')).status).toBe(500);
  });
});
