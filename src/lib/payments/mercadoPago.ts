import { createHmac, timingSafeEqual } from 'node:crypto';
import { getSupabaseAdminClient } from '@/lib/supabase-server';

const API_URL = 'https://api.mercadopago.com';
const REF_PREFIX = 'ativacao:';

interface PagamentoMP {
  id: number;
  status: string;
  currency_id: string;
  transaction_amount: number;
  external_reference: string | null;
  metadata?: { valor_taxa?: number };
}

async function chamarApi<T>(path: string, init?: RequestInit): Promise<T> {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!token) throw new Error('MERCADOPAGO_ACCESS_TOKEN não configurado.');

  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...init?.headers },
    signal: AbortSignal.timeout(10_000),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Mercado Pago respondeu ${res.status} em ${path.split('?')[0]}`);
  return res.json() as Promise<T>;
}

/** Taxa de ativação em reais, definida pelo master em /admin/taxas. */
export async function obterTaxaAtivacao(): Promise<number> {
  const { data, error } = await getSupabaseAdminClient()
    .from('configuracao_taxas')
    .select('taxa_ativacao')
    .eq('id', 1)
    .single();
  const taxa = Number(data?.taxa_ativacao);
  // Sem valor válido, não cobra: melhor falhar do que cobrar errado.
  if (error || !(taxa > 0)) throw new Error(`Taxa de ativação indisponível: ${error?.message ?? 'valor inválido'}`);
  return taxa;
}

/** Cria o Checkout Pro da taxa de ativação e devolve a URL de pagamento. */
export async function criarCheckoutAtivacao(params: { eventoId: string; email?: string; baseUrl: string }): Promise<string> {
  const { eventoId, email, baseUrl } = params;
  const retorno = `${baseUrl}/api/checkout/retorno`;
  const taxa = await obterTaxaAtivacao();

  const preferencia = await chamarApi<{ init_point: string }>('/checkout/preferences', {
    method: 'POST',
    body: JSON.stringify({
      items: [
        {
          id: 'ativacao-evento',
          title: 'Licença Celebraê - Ativação do evento',
          quantity: 1,
          currency_id: 'BRL',
          unit_price: taxa,
        },
      ],
      ...(email ? { payer: { email } } : {}),
      external_reference: `${REF_PREFIX}${eventoId}`,
      metadata: { valor_taxa: taxa },
      // PIX e cartão: sem boleto ("ticket") nem pagamento em caixa ("atm").
      payment_methods: { excluded_payment_types: [{ id: 'ticket' }, { id: 'atm' }] },
      back_urls: { success: retorno, pending: retorno, failure: `${baseUrl}/admin/pagamentos?payment=cancel` },
      // A API recusa auto_return e notification_url com endereço local/http.
      ...(baseUrl.startsWith('https://')
        ? { auto_return: 'approved', notification_url: `${baseUrl}/api/webhooks/mercadopago?source_news=webhooks` }
        : {}),
    }),
  });
  return preferencia.init_point;
}

/**
 * Valida o header x-signature ("ts=...,v1=...") de um webhook.
 * Manifesto assinado: id:<data.id>;request-id:<x-request-id>;ts:<ts>;
 * (partes ausentes na requisição ficam de fora).
 */
export function assinaturaValida(params: {
  signature: string | null;
  requestId: string | null;
  dataId: string;
  secret: string;
}): boolean {
  const partes = new Map(
    (params.signature || '').split(',').map((p) => {
      const i = p.indexOf('=');
      return [p.slice(0, i).trim(), p.slice(i + 1).trim()] as const;
    })
  );
  const ts = partes.get('ts');
  const v1 = partes.get('v1');
  if (!ts || !v1) return false;

  const manifesto =
    `id:${params.dataId.toLowerCase()};` + (params.requestId ? `request-id:${params.requestId};` : '') + `ts:${ts};`;
  const esperado = Buffer.from(createHmac('sha256', params.secret).update(manifesto).digest('hex'));
  const recebido = Buffer.from(v1);
  return esperado.length === recebido.length && timingSafeEqual(esperado, recebido);
}

/**
 * Consulta o pagamento na API e, se for uma taxa de ativação aprovada,
 * ativa o evento. Nunca confia em dados vindos da notificação ou da URL:
 * só o ID é usado. Idempotente, pode rodar várias vezes.
 */
export async function processarPagamentoAtivacao(paymentId: string): Promise<'ativado' | 'ignorado'> {
  if (!/^\d{1,20}$/.test(paymentId)) return 'ignorado';

  const pagamento = await chamarApi<PagamentoMP>(`/v1/payments/${paymentId}`);
  const ref = pagamento.external_reference || '';
  if (!ref.startsWith(REF_PREFIX) || pagamento.status !== 'approved') return 'ignorado';

  // O valor cobrado na criação vem no metadata, então mudar o preço não
  // invalida pagamentos que já estavam em andamento.
  const valorEsperado = pagamento.metadata?.valor_taxa;
  if (!valorEsperado || pagamento.currency_id !== 'BRL' || pagamento.transaction_amount < valorEsperado) {
    console.error(`[Mercado Pago] Pagamento ${pagamento.id} com valor divergente; evento não ativado.`);
    return 'ignorado';
  }

  const { data, error } = await getSupabaseAdminClient()
    .from('eventos')
    .update({ is_active: true, payment_status: 'paid' })
    .eq('id', ref.slice(REF_PREFIX.length))
    .select('id');
  if (error) throw new Error(`Falha ao ativar evento: ${error.message}`);
  if (!data?.length) {
    console.error(`[Mercado Pago] Pagamento ${pagamento.id} aprovado para evento inexistente.`);
    return 'ignorado';
  }
  return 'ativado';
}
