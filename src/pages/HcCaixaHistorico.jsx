// ============================================================================
// HEADCOACH › CAIXA › HISTÓRICO (Yago, 01/12/2026)
// Consulta dos caixas de qualquer dia, de uma loja, de várias ou de todas:
// quem abriu e com quanto (fundo inicial), vendas, suprimentos, retiradas,
// dinheiro esperado × contado, diferença, retirada do fechamento e o saldo que
// ficou no caixa (fundo final). Só carrega ao clicar em BUSCAR; clicar no caixa
// abre os detalhes (movimentos, formas de recebimento, contagem e vendas).
// Só consulta: nada aqui altera o caixa.
// API: /api/hc/caixa/consulta e /api/hc/caixa/:id (exige login) — services/hcCaixa.js
// ============================================================================
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ClockCounterClockwise, MagnifyingGlass, Spinner, X, Funnel, Printer } from '@phosphor-icons/react';
import PageTitle from '../components/ui/PageTitle';
import FiltroEmpresa from '../components/FiltroEmpresa';
import { apiJson } from '../utils/apiAuth';

const API = '/api/hc/caixa';
// padrão dos filtros do projeto
const labelCls = 'block text-xs font-semibold mb-0.5 text-[#000638]';
const inputCls = 'mb-0 border border-[#000638]/30 rounded-lg px-2 py-1.5 w-full focus:outline-none focus:ring-2 focus:ring-[#000638] bg-[#f8f9fb] text-[#000638] placeholder:text-gray-400 text-xs';
// a página nunca fica mais baixa que a lista do filtro de empresas: a área da aba acompanha o conteúdo e,
// com a página curta (antes de buscar), a lista aberta era cortada na altura (Yago, 01/12/2026)
const ALTURA_MINIMA = 'max(600px, calc(100vh - 130px))';
const btnMini = 'inline-flex h-5 items-center gap-1 rounded px-1.5 text-[10px] font-semibold disabled:opacity-50';

const FORMAS = { dinheiro: 'Dinheiro', pix: 'Pix', credito: 'Cartão de crédito', debito: 'Cartão de débito', boleto: 'Boleto', bluecard: 'BlueCard', credito_loja: 'Credev', adiantamento: 'Adiantamento', vale_troca: 'Vale-troca', saldo_bonus: 'Saldo bônus' };
const MOVS = { suprimento: 'Suprimento', retirada: 'Retirada', retirada_fechamento: 'Retirada do fechamento' };
const fmtBRL = (v) => (v == null ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
const fmtDataHora = (d) => (d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
const fmtHora = (d) => (d ? new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—');
const fmtDia = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
const dia = (d = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Recife' }).format(d);
const diasAtras = (n) => dia(new Date(Date.now() - n * 86400000));
const corDaDiferenca = (v) => (v == null || Math.abs(v) < 0.01 ? 'text-gray-500' : v < 0 ? 'font-bold text-rose-700' : 'font-bold text-amber-700');

const Chip = ({ cls, children }) => <span className={`inline-flex items-center rounded-full px-1.5 py-px text-[10px] font-bold ring-1 ${cls}`}>{children}</span>;
const chipDoStatus = (s) => (s === 'fechado' ? <Chip cls="bg-gray-100 text-gray-600 ring-gray-300">fechado</Chip> : <Chip cls="bg-emerald-50 text-emerald-700 ring-emerald-200">aberto</Chip>);

const Bloco = ({ titulo, children, className = '' }) => (
  <section className={`rounded-lg border border-gray-200 bg-white p-2.5 ${className}`}>
    <h4 className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-gray-500">{titulo}</h4>
    {children}
  </section>
);
const Campo = ({ rotulo, children }) => (
  <div className="min-w-0">
    <div className="text-[10px] text-gray-500">{rotulo}</div>
    <div className="break-words text-xs text-gray-900">{children ?? '—'}</div>
  </div>
);
const Conta = ({ rotulo, valor, forte, sinal = '', cls = '' }) => (
  <div className={`flex items-baseline justify-between gap-3 py-0.5 text-xs ${forte ? 'border-t border-gray-200 font-bold text-[#000638]' : 'text-gray-700'}`}>
    <span>{rotulo}</span>
    <span className={`tabular-nums ${cls}`}>
      {sinal}
      {fmtBRL(valor)}
    </span>
  </div>
);

// ─── Detalhes de um caixa ────────────────────────────────────────────────────
function DetalheCaixa({ id, onFechar }) {
  const [d, setD] = useState(null);
  const [erro, setErro] = useState('');
  useEffect(() => {
    let vivo = true;
    apiJson(`${API}/${id}`)
      .then((j) => vivo && setD(j.data))
      .catch((e) => vivo && setErro(e.message));
    return () => {
      vivo = false;
    };
  }, [id]);
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onFechar();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onFechar]);
  const c = d?.caixa;
  const cont = d?.ultimaContagem;
  const fechado = c?.status === 'fechado';
  // formas de recebimento: o que o sistema somou × o que foi informado na contagem
  const formas = useMemo(() => {
    if (!d) return [];
    const chaves = new Set([...Object.keys(d.formas || {}), ...Object.keys(cont?.formas || {})]);
    chaves.delete('dinheiro');
    return [...chaves].map((k) => ({ k, sistema: Number(d.formas?.[k] || 0), informado: cont?.formas?.[k]?.informado ?? null, diferenca: cont?.formas?.[k]?.diferenca ?? null }));
  }, [d, cont]);
  const comprovante = async () => {
    const m = await import('./HcCaixa');
    m.imprimirComprovante(d);
  };
  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/40 p-3" onClick={onFechar}>
      <div className="my-4 w-full max-w-4xl rounded-xl bg-gray-50 shadow-2xl" onClick={(e) => e.stopPropagation()} data-detalhe-caixa>
        <div className="flex items-center justify-between gap-3 rounded-t-xl border-b border-gray-200 bg-white px-3 py-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-[#000638]">{c ? `Caixa de ${fmtDia(c.data_caixa)}` : 'Caixa'}</h3>
            {c && chipDoStatus(c.status)}
            {d && (
              <span className="text-xs text-gray-500">
                {d.empresa.code} · {d.empresa.nome} · caixa nº {c.id}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {fechado && (
              <button type="button" className={`${btnMini} h-7 bg-gray-100 px-2 text-gray-700 hover:bg-gray-200`} onClick={comprovante} title="Imprimir o comprovante do fechamento">
                <Printer size={12} /> Comprovante
              </button>
            )}
            <button type="button" className="rounded p-1 text-gray-400 hover:bg-gray-100" onClick={onFechar} title="Fechar">
              <X size={16} />
            </button>
          </div>
        </div>
        <div className="space-y-2 p-3">
          {erro && <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-900 ring-1 ring-rose-200">{erro}</div>}
          {!d && !erro && (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-gray-500">
              <Spinner size={14} className="animate-spin" /> Carregando o caixa…
            </div>
          )}
          {d && (
            <>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                <Bloco titulo="Abertura">
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                    <Campo rotulo="Aberto em">{fmtDataHora(c.aberto_em)}</Campo>
                    <Campo rotulo="Aberto por">{c.aberto_por}</Campo>
                    <Campo rotulo="Fundo inicial (saldo de abertura)">
                      <b>{fmtBRL(c.fundo_inicial)}</b>
                    </Campo>
                    <Campo rotulo="Fundo que o caixa anterior deixou">{c.fundo_sugerido == null ? '—' : fmtBRL(c.fundo_sugerido)}</Campo>
                    {c.observacao_abertura && (
                      <div className="col-span-2">
                        <Campo rotulo="Observação">{c.observacao_abertura}</Campo>
                      </div>
                    )}
                  </div>
                </Bloco>
                <Bloco titulo="Fechamento">
                  {fechado ? (
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                      <Campo rotulo="Fechado em">{fmtDataHora(c.fechado_em)}</Campo>
                      <Campo rotulo="Fechado por">{c.fechado_por}</Campo>
                      <Campo rotulo="Retirada do fechamento">{fmtBRL(c.retirada_fechamento)}</Campo>
                      <Campo rotulo="Fundo final (saldo que ficou)">
                        <b>{fmtBRL(c.fundo_final)}</b>
                      </Campo>
                      {c.observacao_fechamento && (
                        <div className="col-span-2">
                          <Campo rotulo="Observação">{c.observacao_fechamento}</Campo>
                        </div>
                      )}
                      {c.reaberto_em && (
                        <div className="col-span-2">
                          <Campo rotulo="Reaberto">
                            {fmtDataHora(c.reaberto_em)} · {c.reaberto_por}
                            {c.reabertura_motivo ? ` · ${c.reabertura_motivo}` : ''}
                          </Campo>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-gray-500">O caixa ainda está aberto: os valores abaixo são os de agora.</p>
                  )}
                </Bloco>
              </div>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                <Bloco titulo="Dinheiro no caixa">
                  <Conta rotulo="Fundo inicial" valor={d.dinheiro.fundo} />
                  <Conta rotulo="Vendas em dinheiro" valor={d.dinheiro.vendas} sinal="+ " />
                  <Conta rotulo="Suprimentos" valor={d.dinheiro.suprimentos} sinal="+ " />
                  <Conta rotulo="Retiradas" valor={d.dinheiro.retiradas} sinal="− " />
                  <Conta rotulo="Dinheiro esperado" valor={d.dinheiro.esperado} forte />
                  <Conta rotulo={`Dinheiro contado${cont ? ` (${fmtDataHora(cont.em)} · ${cont.por || ''})` : ''}`} valor={cont ? cont.dinheiro_contado : null} />
                  <Conta rotulo="Diferença no dinheiro" valor={cont ? cont.diferenca_dinheiro : null} cls={corDaDiferenca(cont?.diferenca_dinheiro)} />
                </Bloco>
                <Bloco titulo={`Vendas · ${d.qtdVendas} · ${fmtBRL(d.totalVendas)}`}>
                  <table className="w-full text-[11px]">
                    <thead className="text-[10px] uppercase tracking-wide text-gray-500">
                      <tr className="border-b border-gray-200">
                        <th className="py-1 text-left">Forma</th>
                        <th className="py-1 text-right">Sistema</th>
                        <th className="py-1 text-right">Informado</th>
                        <th className="py-1 text-right">Diferença</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      <tr>
                        <td className="py-1">Dinheiro</td>
                        <td className="py-1 text-right tabular-nums">{fmtBRL(d.dinheiro.vendas)}</td>
                        <td className="py-1 text-right text-gray-400">ver ao lado</td>
                        <td className="py-1 text-right text-gray-400">—</td>
                      </tr>
                      {formas.map((f) => (
                        <tr key={f.k}>
                          <td className="py-1">{FORMAS[f.k] || f.k}</td>
                          <td className="py-1 text-right tabular-nums">{fmtBRL(f.sistema)}</td>
                          <td className="py-1 text-right tabular-nums">{fmtBRL(f.informado)}</td>
                          <td className={`py-1 text-right tabular-nums ${corDaDiferenca(f.diferenca)}`}>{fmtBRL(f.diferenca)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {d.totalDevolucoes > 0 && (
                    <p className="mt-1 text-[11px] text-gray-500">
                      Devoluções (trocas): {d.qtdDevolucoes} · {fmtBRL(d.totalDevolucoes)} · faturamento do caixa {fmtBRL(d.faturamento)}
                    </p>
                  )}
                  {cont && <p className="mt-1 text-[11px] text-gray-500">Diferença total da contagem: <b className={corDaDiferenca(cont.diferenca_total)}>{fmtBRL(cont.diferenca_total)}</b></p>}
                </Bloco>
              </div>
              <Bloco titulo={`Suprimentos e retiradas · ${d.movimentos.length}`}>
                {d.movimentos.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full whitespace-nowrap text-[11px]">
                      <thead className="text-[10px] uppercase tracking-wide text-gray-500">
                        <tr className="border-b border-gray-200">
                          <th className="py-1 pr-2 text-left">Quando</th>
                          <th className="py-1 pr-2 text-left">Tipo</th>
                          <th className="py-1 pr-2 text-right">Valor</th>
                          <th className="py-1 pr-2 text-left">Motivo</th>
                          <th className="py-1 pr-2 text-left">Por</th>
                          <th className="py-1 text-left">Estorno</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {d.movimentos.map((m) => (
                          <tr key={m.id} className={m.estornado_em ? 'text-gray-400 line-through' : ''}>
                            <td className="py-1 pr-2 tabular-nums">{fmtDataHora(m.em)}</td>
                            <td className="py-1 pr-2">{MOVS[m.tipo] || m.tipo}</td>
                            <td className="py-1 pr-2 text-right font-semibold tabular-nums">{fmtBRL(m.valor)}</td>
                            <td className="max-w-[320px] truncate py-1 pr-2" title={m.motivo || ''}>{m.motivo || '—'}</td>
                            <td className="py-1 pr-2">{m.por || '—'}</td>
                            <td className="py-1 no-underline">{m.estornado_em ? `${fmtDataHora(m.estornado_em)} · ${m.estornado_por || ''}${m.estorno_motivo ? ` · ${m.estorno_motivo}` : ''}` : '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-gray-400">Nenhum suprimento ou retirada neste caixa.</p>
                )}
              </Bloco>
              <Bloco titulo={`Transações do caixa · ${d.vendas.length}`}>
                {d.vendas.length ? (
                  <div className="max-h-72 overflow-auto">
                    <table className="w-full whitespace-nowrap text-[11px]">
                      <thead className="sticky top-0 bg-white text-[10px] uppercase tracking-wide text-gray-500">
                        <tr className="border-b border-gray-200">
                          <th className="py-1 pr-2 text-left">Hora</th>
                          <th className="py-1 pr-2 text-right">Transação</th>
                          <th className="py-1 pr-2 text-left">Nota</th>
                          <th className="py-1 pr-2 text-left">Cliente</th>
                          <th className="py-1 pr-2 text-left">Vendedor</th>
                          <th className="py-1 pr-2 text-left">Pagamento</th>
                          <th className="py-1 pr-2 text-left">Situação</th>
                          <th className="py-1 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {d.vendas.map((v) => (
                          <tr key={v.id} className={v.status === 'cancelada' ? 'text-gray-400' : ''}>
                            <td className="py-1 pr-2 tabular-nums">{fmtHora(v.em)}</td>
                            <td className="py-1 pr-2 text-right tabular-nums">{v.id}</td>
                            <td className="py-1 pr-2">{v.nf || '—'}</td>
                            <td className="max-w-[200px] truncate py-1 pr-2">{v.cliente || 'Consumidor'}</td>
                            <td className="max-w-[160px] truncate py-1 pr-2">{v.vendedor || '—'}</td>
                            <td className="max-w-[180px] truncate py-1 pr-2">{v.tipo === 'troca' ? 'Troca' : v.formas || '—'}</td>
                            <td className="py-1 pr-2">{v.status === 'autorizada' ? (v.tipo === 'troca' ? 'devolução' : 'ok') : v.status === 'cancelada' ? 'cancelada' : 'sem nota'}</td>
                            <td className={`py-1 text-right font-semibold tabular-nums ${v.status === 'cancelada' ? 'line-through' : ''}`}>{fmtBRL(v.total)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-gray-400">Nenhuma transação neste caixa.</p>
                )}
              </Bloco>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function HcCaixaHistorico() {
  const [lojas, setLojas] = useState(null); // empresas que o usuário opera no caixa
  const [empresasSelecionadas, setEmpresasSelecionadas] = useState([]);
  const [de, setDe] = useState(diasAtras(6));
  const [ate, setAte] = useState(dia());
  const [situacao, setSituacao] = useState('');
  const [d, setD] = useState(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const [aberto, setAberto] = useState(null);
  const pedido = useRef(0);

  useEffect(() => {
    apiJson(`${API}/empresas`)
      .then((j) => setLojas(j.data?.empresas || []))
      .catch((e) => {
        setLojas([]);
        setErro(e.message);
      });
  }, []);
  const codigosDasLojas = useMemo(() => (lojas || []).map((l) => String(l.code)), [lojas]);

  // só carrega quando clica em BUSCAR
  const buscar = useCallback(
    async (e) => {
      e?.preventDefault?.();
      const empresas = empresasSelecionadas.map((x) => Number(x.cd_empresa)).filter((c) => codigosDasLojas.includes(String(c)));
      if (!empresas.length) {
        setErro('Selecione ao menos uma empresa.');
        return;
      }
      const meu = ++pedido.current;
      setCarregando(true);
      setErro('');
      try {
        const p = new URLSearchParams();
        // todas marcadas = todas as lojas (o servidor entende a lista vazia assim)
        if (empresas.length !== codigosDasLojas.length) p.set('empresas', empresas.join(','));
        if (de) p.set('de', de);
        if (ate) p.set('ate', ate);
        if (situacao) p.set('situacao', situacao);
        const j = await apiJson(`${API}/consulta?${p.toString()}`);
        if (meu === pedido.current) setD(j.data);
      } catch (err) {
        if (meu === pedido.current) setErro(err.message);
      } finally {
        if (meu === pedido.current) setCarregando(false);
      }
    },
    [empresasSelecionadas, codigosDasLojas, de, ate, situacao],
  );

  const r = d?.resumo;
  const th = 'px-2 py-1.5 text-left font-semibold';
  const thN = 'px-2 py-1.5 text-right font-semibold';
  const td = 'px-2 py-[3px]';
  const tdN = 'px-2 py-[3px] text-right tabular-nums';

  return (
    <div className="w-full flex flex-col items-stretch justify-start py-3 px-2" style={{ minHeight: ALTURA_MINIMA }}>
      <PageTitle title="Histórico de Caixa" subtitle="Abertura, saldos, contagem e fechamento dos caixas de qualquer dia, por loja" icon={ClockCounterClockwise} iconColor="text-indigo-600" />

      <form onSubmit={buscar} className="mb-3 flex flex-col bg-white p-3 rounded-lg shadow-md w-full border border-[#000638]/10" data-filtros>
        <div className="mb-2">
          <span className="text-lg font-bold text-[#000638] flex items-center gap-1">
            <Funnel size={18} weight="bold" />
            Filtros
          </span>
          <span className="text-xs text-gray-500 mt-1">Selecione as empresas e o período (pela data do caixa)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(220px,1.6fr)_140px_140px_150px_auto] gap-2">
          <div data-filtro-empresa>
            {lojas && lojas.length > 0 ? (
              <FiltroEmpresa empresasSelecionadas={empresasSelecionadas} onSelectEmpresas={setEmpresasSelecionadas} restrictCodes={codigosDasLojas} autoSelectAll />
            ) : (
              <>
                <label className={labelCls}>Empresas</label>
                <div className={`${inputCls} text-gray-400`}>{lojas ? 'Nenhuma empresa disponível' : 'Carregando empresas...'}</div>
              </>
            )}
          </div>
          <div>
            <label className={labelCls}>Data Início</label>
            <input type="date" data-de className={inputCls} value={de} onChange={(e) => setDe(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Data Fim</label>
            <input type="date" data-ate className={inputCls} value={ate} onChange={(e) => setAte(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Situação</label>
            <select data-situacao className={inputCls} value={situacao} onChange={(e) => setSituacao(e.target.value)}>
              <option value="">Todos</option>
              <option value="aberto">Abertos</option>
              <option value="fechado">Fechados</option>
            </select>
          </div>
          <div className="flex items-end">
            <button type="submit" data-buscar disabled={carregando || !lojas} className="flex items-center gap-1 bg-[#000638] text-white px-3 py-1 rounded-lg hover:bg-[#fe0000] disabled:opacity-50 disabled:cursor-not-allowed transition-colors h-7 text-xs font-bold shadow-md tracking-wide uppercase">
              {carregando ? <Spinner size={12} className="animate-spin" /> : <MagnifyingGlass size={12} weight="bold" />}
              <span>Buscar</span>
            </button>
          </div>
        </div>
      </form>

      {erro && <div className="mb-2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-900 ring-1 ring-rose-200" data-erro>{erro}</div>}
      {!d && !carregando && !erro && (
        <div className="rounded-lg border border-dashed border-gray-300 bg-white px-3 py-10 text-center text-xs text-gray-500" data-vazio>
          Escolha as empresas e o período e clique em <b>Buscar</b> para ver os caixas.
        </div>
      )}

      {d && (
        <div className="overflow-hidden rounded-lg border border-[#000638]/10 bg-white shadow-md" data-resultado>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-gray-200 px-2.5 py-1.5 text-[11px] text-gray-600" data-total>
            <span>
              <b className="text-[#000638]">{d.total}</b> caixa(s)
            </span>
            <span className="text-gray-300">|</span>
            <span>
              <b className="text-emerald-700">{r.abertos}</b> abertos · <b className="text-gray-600">{r.fechados}</b> fechados
            </span>
            <span>
              <b className="text-[#000638]">{r.qtdVendas}</b> vendas · <b className="text-[#000638]">{fmtBRL(r.totalVendas)}</b>
            </span>
            <span>dinheiro {fmtBRL(r.vendasDinheiro)}</span>
            <span>suprimentos {fmtBRL(r.suprimentos)}</span>
            <span>retiradas {fmtBRL(r.retiradas)}</span>
            <span>
              <b className={r.comDiferenca ? 'text-rose-700' : 'text-gray-600'}>{r.comDiferenca}</b> com diferença no dinheiro ({fmtBRL(r.diferencaDinheiro)})
            </span>
            {carregando && <Spinner size={13} className="animate-spin text-indigo-600" />}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-[11px] leading-tight" data-tabela>
              <thead className="bg-[#000638] text-[10px] uppercase tracking-wide text-white">
                <tr>
                  <th className={th}>Emp.</th>
                  <th className={th}>Loja</th>
                  <th className={th}>Data do caixa</th>
                  <th className={th}>Situação</th>
                  <th className={th}>Aberto em</th>
                  <th className={th}>Aberto por</th>
                  <th className={thN}>Fundo inicial</th>
                  <th className={thN}>Vendas</th>
                  <th className={thN}>Total vendido</th>
                  <th className={thN}>Em dinheiro</th>
                  <th className={thN}>Suprimentos</th>
                  <th className={thN}>Retiradas</th>
                  <th className={thN}>Dinheiro esperado</th>
                  <th className={thN}>Contado</th>
                  <th className={thN}>Diferença</th>
                  <th className={thN}>Retirada fech.</th>
                  <th className={thN}>Fundo final</th>
                  <th className={th}>Fechado em</th>
                  <th className={th}>Fechado por</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {d.caixas.map((c) => (
                  <tr key={c.id} data-caixa={c.id} data-status={c.status} onClick={() => setAberto(c.id)} title="Abrir os detalhes do caixa" className="cursor-pointer text-gray-800 hover:bg-indigo-50">
                    <td className={`${td} font-bold tabular-nums text-[#000638]`}>{c.empresa}</td>
                    <td className={`${td} max-w-[170px] truncate`}>{c.empresaNome}</td>
                    <td className={`${td} font-semibold tabular-nums`}>{fmtDia(c.dataCaixa)}</td>
                    <td className={td}>{chipDoStatus(c.status)}</td>
                    <td className={`${td} tabular-nums`}>{fmtDataHora(c.abertoEm)}</td>
                    <td className={`${td} max-w-[150px] truncate`} title={c.abertoPor || ''}>{c.abertoPor || '—'}</td>
                    <td className={`${tdN} font-semibold`}>{fmtBRL(c.fundoInicial)}</td>
                    <td className={tdN}>{c.qtdVendas}</td>
                    <td className={`${tdN} font-semibold`}>{fmtBRL(c.totalVendas)}</td>
                    <td className={tdN}>{fmtBRL(c.vendasDinheiro)}</td>
                    <td className={tdN}>{c.suprimentos ? fmtBRL(c.suprimentos) : '—'}</td>
                    <td className={tdN}>{c.retiradas ? fmtBRL(c.retiradas) : '—'}</td>
                    <td className={`${tdN} font-semibold`}>{fmtBRL(c.dinheiroEsperado)}</td>
                    <td className={tdN}>{fmtBRL(c.dinheiroContado)}</td>
                    <td className={`${tdN} ${corDaDiferenca(c.diferencaDinheiro)}`}>{fmtBRL(c.diferencaDinheiro)}</td>
                    <td className={tdN}>{c.retiradaFechamento ? fmtBRL(c.retiradaFechamento) : '—'}</td>
                    <td className={`${tdN} font-bold text-[#000638]`}>{fmtBRL(c.fundoFinal)}</td>
                    <td className={`${td} tabular-nums`}>{fmtDataHora(c.fechadoEm)}</td>
                    <td className={`${td} max-w-[150px] truncate`} title={c.fechadoPor || ''}>{c.fechadoPor || '—'}</td>
                  </tr>
                ))}
                {!d.caixas.length && (
                  <tr>
                    <td colSpan={19} className="px-3 py-8 text-center text-xs text-gray-400">
                      Nenhum caixa neste filtro.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {d && <p className="mt-1.5 text-[10.5px] text-gray-400">Caixa fechado mostra os valores gravados no fechamento; caixa aberto, os de agora. Clique no caixa para ver suprimentos, retiradas, contagem e as transações.</p>}

      {aberto && <DetalheCaixa id={aberto} onFechar={() => setAberto(null)} />}
    </div>
  );
}
