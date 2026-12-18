import { NextResponse } from 'next/server';
import { assinaturaValida, processarPagamentoAtivacao } from '@/lib/payments/mercadoPago';

/**
 * Notificações do Mercado Pago. Responder fora de 2xx faz o Mercado Pago
 * reenviar, então só falhas temporárias devolvem 500.
 */
export async function POST(req: Request) {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (!secret) {
    console.error('[Webhook Mercado Pago] MERCADOPAGO_WEBHOOK_SECRET não configurado.');
    return NextResponse.json({ error: 'Configuração incompleta' }, { status: 500 });
  }

  const { searchParams } = new URL(req.url);
  const dataId = searchParams.get('data.id') || '';
  const valida = assinaturaValida({
    signature: req.headers.get('x-signature'),
    requestId: req.headers.get('x-request-id'),
    dataId,
    secret,
  });
  if (!dataId || !valida) {
    return NextResponse.json({ error: 'Assinatura inválida' }, { status: 401 });
  }

  if (searchParams.get('type') !== 'payment') return NextResponse.json({ received: true });

  try {
    await processarPagamentoAtivacao(dataId);
    return NextResponse.json({ received: true });
  } catch (err) {
    console.error('[Webhook Mercado Pago] Erro ao processar pagamento:', err);
    return NextResponse.json({ error: 'Erro ao processar' }, { status: 500 });
  }
}
