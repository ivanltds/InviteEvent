'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useEvent } from '@/lib/contexts/EventContext';
import { taxasService, validarTaxas, type Taxas } from '@/lib/services/taxasService';
import styles from './Taxas.module.css';

/** Aceita "29.99" e "29,99"; vazio vira NaN e cai na validação. */
const paraNumero = (texto: string) => (texto.trim() ? Number(texto.replace(',', '.')) : NaN);
const paraTexto = (valor: number) => Number(valor).toFixed(2).replace('.', ',');

export default function TaxasPage() {
  const { userProfile, loading: contextLoading } = useEvent();
  const router = useRouter();
  const isMaster = !!userProfile?.is_master;

  const [ativacao, setAtivacao] = useState('');
  const [tipo, setTipo] = useState<Taxas['presentes_tipo']>('percentual');
  const [presentes, setPresentes] = useState('');
  const [atualizadoEm, setAtualizadoEm] = useState<string>();
  const [carregado, setCarregado] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);

  const preencher = (t: Taxas) => {
    setAtivacao(paraTexto(t.taxa_ativacao));
    setTipo(t.presentes_tipo);
    setPresentes(paraTexto(t.presentes_valor));
    setAtualizadoEm(t.atualizado_em);
  };

  useEffect(() => {
    if (!contextLoading && !isMaster) router.replace('/admin/dashboard');
  }, [contextLoading, isMaster, router]);

  useEffect(() => {
    if (!isMaster) return;
    taxasService
      .obter()
      .then((t) => {
        preencher(t);
        setCarregado(true);
      })
      .catch((err) => {
        console.error('[Taxas] Erro ao carregar:', err);
        setAviso({ ok: false, texto: 'Não foi possível carregar as taxas. Recarregue a página.' });
      });
  }, [isMaster]);

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    const taxas: Taxas = {
      taxa_ativacao: paraNumero(ativacao),
      presentes_tipo: tipo,
      presentes_valor: paraNumero(presentes),
    };
    const erro = validarTaxas(taxas);
    if (erro) return setAviso({ ok: false, texto: erro });

    setSalvando(true);
    setAviso(null);
    try {
      preencher(await taxasService.salvar(taxas));
      setAviso({ ok: true, texto: 'Taxas salvas. Os próximos pagamentos já usam o novo valor.' });
    } catch (err) {
      console.error('[Taxas] Erro ao salvar:', err);
      setAviso({ ok: false, texto: 'Não foi possível salvar. Tente novamente.' });
    } finally {
      setSalvando(false);
    }
  };

  if (!isMaster) return null;

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Taxas</h1>
      <p className={styles.subtitle}>Valores cobrados pela plataforma, válidos para todos os eventos.</p>

      <form onSubmit={salvar} noValidate>
        <section className={styles.card}>
          <h2>Ativação do evento</h2>
          <p>Cobrada uma vez por evento, pelo Mercado Pago. Pagamentos já iniciados mantêm o valor antigo.</p>
          <label className={styles.field}>
            Valor (R$)
            <input inputMode="decimal" value={ativacao} onChange={(e) => setAtivacao(e.target.value)} disabled={!carregado} />
          </label>
        </section>

        <section className={styles.card}>
          <h2>Presentes e gravata</h2>
          <p className={styles.notice}>
            Ainda não é cobrada. O valor fica salvo e passa a valer quando a divisão de pagamentos for ativada.
          </p>
          <div className={styles.fields}>
            <label className={styles.field}>
              Tipo
              <select value={tipo} onChange={(e) => setTipo(e.target.value as Taxas['presentes_tipo'])} disabled={!carregado}>
                <option value="percentual">Porcentagem</option>
                <option value="fixo">Valor fixo</option>
              </select>
            </label>
            <label className={styles.field}>
              {tipo === 'percentual' ? 'Taxa por presente (%)' : 'Taxa por presente (R$)'}
              <input inputMode="decimal" value={presentes} onChange={(e) => setPresentes(e.target.value)} disabled={!carregado} />
            </label>
          </div>
        </section>

        <div className={styles.actions}>
          <button type="submit" className={styles.save} disabled={!carregado || salvando}>
            {salvando ? 'Salvando...' : 'Salvar taxas'}
          </button>
          {aviso && (
            <span role={aviso.ok ? 'status' : 'alert'} className={aviso.ok ? styles.ok : styles.error}>
              {aviso.texto}
            </span>
          )}
        </div>
        {atualizadoEm && (
          <p className={styles.updated}>Última alteração: {new Date(atualizadoEm).toLocaleString('pt-BR')}</p>
        )}
      </form>
    </div>
  );
}
