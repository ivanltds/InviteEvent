import { supabase } from '@/lib/supabase';

export interface Taxas {
  taxa_ativacao: number;
  presentes_tipo: 'percentual' | 'fixo';
  presentes_valor: number;
  atualizado_em?: string;
}

const COLUNAS = 'taxa_ativacao, presentes_tipo, presentes_valor, atualizado_em';

/** Mesmos limites da tabela configuracao_taxas. Devolve a mensagem de erro, ou null. */
export function validarTaxas(t: Taxas): string | null {
  if (!(t.taxa_ativacao >= 1 && t.taxa_ativacao <= 1000)) {
    return 'A taxa de ativação deve ficar entre R$ 1,00 e R$ 1.000,00.';
  }
  const limite = t.presentes_tipo === 'percentual' ? 50 : 1000;
  if (!(t.presentes_valor >= 0 && t.presentes_valor <= limite)) {
    return t.presentes_tipo === 'percentual'
      ? 'A taxa dos presentes deve ficar entre 0% e 50%.'
      : 'A taxa dos presentes deve ficar entre R$ 0,00 e R$ 1.000,00.';
  }
  return null;
}

/** Leitura e edição pelo painel. O RLS só libera contas master. */
export const taxasService = {
  async obter(): Promise<Taxas> {
    const { data, error } = await supabase.from('configuracao_taxas').select(COLUNAS).eq('id', 1).single();
    if (error) throw error;
    return data as Taxas;
  },

  async salvar(taxas: Taxas): Promise<Taxas> {
    const { data, error } = await supabase
      .from('configuracao_taxas')
      .update({
        taxa_ativacao: taxas.taxa_ativacao,
        presentes_tipo: taxas.presentes_tipo,
        presentes_valor: taxas.presentes_valor,
        atualizado_em: new Date().toISOString(),
      })
      .eq('id', 1)
      .select(COLUNAS)
      .single();
    if (error) throw error;
    return data as Taxas;
  },
};
