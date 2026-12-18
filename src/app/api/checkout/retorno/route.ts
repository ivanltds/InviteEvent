import { NextResponse } from 'next/server';
import { processarPagamentoAtivacao } from '@/lib/payments/mercadoPago';

/**
 * Volta do Checkout Pro. Confirma o pagamento na API antes de redirecionar,
 * para o painel já abrir ativo mesmo se o webhook atrasar.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  let status = 'pending';
  try {
    const paymentId = url.searchParams.get('payment_id') || '';
    if ((await processarPagamentoAtivacao(paymentId)) === 'ativado') status = 'success';
  } catch (err) {
    // O webhook ainda vai confirmar; não bloqueia a volta do cliente.
    console.error('[Checkout] Erro ao confirmar pagamento no retorno:', err);
  }
  return NextResponse.redirect(new URL(`/admin/dashboard?payment=${status}`, url.origin));
}
