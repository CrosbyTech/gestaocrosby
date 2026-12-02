// ============================================================================
// HEADCOACH › FINANCEIRO › CONTAS A RECEBER › LIMITE DE CLIENTES (Yago, 02/12/2026)
// Limite de compra a prazo (boleto / fatura) das FRANQUIAS — clientes com nome
// fantasia "F<número> - CROSBY <nome>". O financeiro digita o limite e TRAVA:
// com a trava, o Faturamento e o Faturamento Brejinho só faturam em boleto se o
// que a franquia já tem em aberto + a venda couber no limite.
// Clicar na franquia abre os boletos em aberto e o histórico das mudanças.
// API: /api/hc/limites-clientes (exige login) — services/hcLimiteClientes.js
// ============================================================================
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LockKey, LockKeyOpen, MagnifyingGlass, Spinner, X, ArrowsClockwise, FloppyDisk, Funnel } from '@phosphor-icons/react';
import PageTitle from '../components/ui/PageTitle';
import { apiJson } from '../utils/apiAuth';

const API = '/api/hc/limites-clientes';
const ALTURA_MINIMA = 'max(600px, calc(100vh - 130px))';
const labelCls = 'block text-xs font-semibold mb-0.5 text-[#000638]';
const inputCls = 'mb-0 border border-[#000638]/30 rounded-lg px-2 py-1.5 w-full focus:outline-none focus:ring-2 focus:ring-[#000638] bg-[#f8f9fb] text-[#000638] placeholder:text-gray-400 text-xs';
const btnMini = 'inline-flex h-5 items-center gap-1 rounded px-1.5 text-[10px] font-semibold disabled:opacity-50';

const fmtBRL = (v) => (v == null ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
const fmtNum = (v) => (v == null ? '' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const fmtDia = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
const fmtDataHora = (d) => (d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
const fmtCnpj = (v) => {
  const d = String(v ?? '').replace(/\D/g, '');
  return d.length === 14 ? d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5') : v || '';
};
// "1.234,56" / "1234.56" / "1234" → número (null se vazio; NaN se não for número)
const lerValor = (txt) => {
  const s = String(txt ?? '').trim();
  if (!s) return null;
  const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
};
const semAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const SITUACOES = {
  'sem limite': { label: 'sem limite', cls: 'bg-gray-100 text-gray-500 ring-gray-200' },
  'limite sem trava': { label: 'limite sem trava', cls: 'bg-sky-50 text-sky-700 ring-sky-200' },
  'dentro do limite': { label: 'travado · dentro do limite', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  estourado: { label: 'travado · ESTOURADO', cls: 'bg-rose-50 text-rose-700 ring-rose-200' },
};
const Chip = ({ cls, children }) => <span className={`inline-flex items-center rounded-full px-1.5 py-px text-[10px] font-bold ring-1 ${cls}`}>{children}</span>;

// ─── Detalhe: boletos em aberto e histórico ──────────────────────────────────
function DetalheLimite({ code, onFechar }) {
  const [d, setD] = useState(null);
  const [erro, setErro] = useState('');
  useEffect(() => {
    let vivo = true;
    apiJson(`${API}/${code}`)
      .then((j) => vivo && setD(j.data))
      .catch((e) => vivo && setErro(e.message));
    return () => {
      vivo = false;
    };
  }, [code]);
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onFechar();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onFechar]);
  const S = d ? SITUACOES[d.situacao] : null;
  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/40 p-3" onClick={onFechar}>
      <div className="my-4 w-full max-w-4xl rounded-xl bg-gray-50 shadow-2xl" onClick={(e) => e.stopPropagation()} data-detalhe-limite>
        <div className="flex items-center justify-between gap-3 rounded-t-xl border-b border-gray-200 bg-white px-3 py-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-[#000638]">{d ? d.cliente.nome : 'Limite do cliente'}</h3>
            {S && <Chip cls={S.cls}>{S.label}</Chip>}
            {d && (
              <span className="text-xs text-gray-500">
                código {d.cliente.code} · {fmtCnpj(d.cliente.cnpj)}
              </span>
            )}
          </div>
          <button type="button" className="rounded p-1 text-gray-400 hover:bg-gray-100" onClick={onFechar} title="Fechar">
            <X size={16} />
          </button>
        </div>
        <div className="space-y-2 p-3">
          {erro && <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-900 ring-1 ring-rose-200">{erro}</div>}
          {!d && !erro && (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-gray-500">
              <Spinner size={14} className="animate-spin" /> Carregando…
            </div>
          )}
          {d && (
            <>
              {d.avisoAntigo && <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">{d.avisoAntigo}</div>}
              <section className="grid grid-cols-2 gap-2 rounded-lg border border-gray-200 bg-white p-2.5 text-xs md:grid-cols-5">
                {[
                  ['Limite', d.limite == null ? 'sem limite' : fmtBRL(d.limite)],
                  ['A vencer', fmtBRL(d.aVencer)],
                  ['Vencido', fmtBRL(d.vencido)],
                  ['Em aberto', fmtBRL(d.emAberto)],
                  ['Disponível', d.disponivel == null ? '—' : fmtBRL(d.disponivel)],
                ].map(([r, v]) => (
                  <div key={r}>
                    <div className="text-[10px] text-gray-500">{r}</div>
                    <div className={`font-bold tabular-nums ${r === 'Disponível' && d.disponivel < 0 ? 'text-rose-700' : r === 'Vencido' && d.vencido > 0 ? 'text-rose-700' : 'text-[#000638]'}`}>{v}</div>
                  </div>
                ))}
              </section>
              <section className="rounded-lg border border-gray-200 bg-white p-2.5">
                <h4 className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-gray-500">Boletos em aberto · {d.titulos.length}</h4>
                {d.titulos.length ? (
                  <div className="max-h-80 overflow-auto">
                    <table className="w-full whitespace-nowrap text-[11px]">
                      <thead className="sticky top-0 bg-white text-[10px] uppercase tracking-wide text-gray-500">
                        <tr className="border-b border-gray-200">
                          <th className="py-1 pr-2 text-left">Vencimento</th>
                          <th className="py-1 pr-2 text-left">Situação</th>
                          <th className="py-1 pr-2 text-left">Base</th>
                          <th className="py-1 pr-2 text-right">Empresa</th>
                          <th className="py-1 pr-2 text-right">Fatura</th>
                          <th className="py-1 pr-2 text-right">Parcela</th>
                          <th className="py-1 pr-2 text-left">Emissão</th>
                          <th className="py-1 pr-2 text-left">Portador</th>
                          <th className="py-1 text-right">Valor</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {d.titulos.map((t) => (
                          <tr key={`${t.base}-${t.fatura}-${t.parcela}`} className={t.situacao === 'vencido' ? 'text-rose-700' : ''}>
                            <td className="py-1 pr-2 tabular-nums">{fmtDia(t.vencimento)}</td>
                            <td className="py-1 pr-2">{t.situacao}</td>
                            <td className="py-1 pr-2">{t.base}</td>
                            <td className="py-1 pr-2 text-right tabular-nums">{t.empresa}</td>
                            <td className="py-1 pr-2 text-right tabular-nums">{t.fatura}</td>
                            <td className="py-1 pr-2 text-right tabular-nums">{t.parcela}</td>
                            <td className="py-1 pr-2 tabular-nums">{fmtDia(t.emissao)}</td>
                            <td className="max-w-[220px] truncate py-1 pr-2">{t.portador || '—'}</td>
                            <td className="py-1 text-right font-semibold tabular-nums">{fmtBRL(t.valor)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-gray-400">Nenhum boleto em aberto.</p>
                )}
              </section>
              <section className="rounded-lg border border-gray-200 bg-white p-2.5">
                <h4 className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-gray-500">Histórico do limite · {d.historico.length}</h4>
                {d.historico.length ? (
                  <ul className="space-y-1 text-[11px]">
                    {d.historico.map((h, i) => (
                      <li key={i}>
                        <b className="tabular-nums">{fmtDataHora(h.em)}</b> · {h.por || '—'} · limite {h.limiteAntes == null ? 'sem limite' : fmtBRL(h.limiteAntes)} → <b>{h.limiteDepois == null ? 'sem limite' : fmtBRL(h.limiteDepois)}</b> · {h.travadoDepois ? 'travado' : 'sem trava'}
                        {h.observacao ? <span className="text-gray-500"> · {h.observacao}</span> : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-gray-400">O limite deste cliente ainda não foi alterado.</p>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function HcLimiteClientes() {
  const [d, setD] = useState(null);
  const [carregando, setCarregando] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState(null);
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState('');
  const [rascunho, setRascunho] = useState({}); // code → { limite: texto, travado: bool }
  const [salvando, setSalvando] = useState(null);
  const [aberto, setAberto] = useState(null);

  const carregar = useCallback(async (atualizar = false) => {
    atualizar ? setAtualizando(true) : setCarregando(true);
    setErro('');
    try {
      const j = await apiJson(`${API}${atualizar ? '?atualizar=1' : ''}`, { timeoutMs: 180000 });
      setD(j.data);
    } catch (e) {
      setErro(e.message);
    } finally {
      setCarregando(false);
      setAtualizando(false);
    }
  }, []);
  useEffect(() => {
    carregar(false);
  }, [carregar]);

  const linhas = useMemo(() => {
    if (!d) return [];
    const t = semAcento(busca.trim());
    const num = busca.replace(/\D/g, '');
    return d.franquias.filter((f) => {
      if (filtro === 'travadas' && !f.travado) return false;
      if (filtro === 'sem' && f.limite != null) return false;
      if (filtro === 'estouradas' && f.situacao !== 'estourado') return false;
      if (filtro === 'aberto' && !(f.emAberto > 0)) return false;
      if (!t) return true;
      return semAcento(f.fantasia).includes(t) || semAcento(f.razao).includes(t) || (num && (String(f.code) === num || String(f.cnpj || '').includes(num) || String(f.numero) === String(Number(num))));
    });
  }, [d, busca, filtro]);

  // valores da linha: o que está digitado (rascunho) ou o que está gravado
  const daLinha = (f) => {
    const r = rascunho[f.code];
    return { limite: r ? r.limite : fmtNum(f.limite), travado: r ? r.travado : !!f.travado };
  };
  const mudou = (f) => {
    const r = rascunho[f.code];
    if (!r) return false;
    const v = lerValor(r.limite);
    return !(v === (f.limite == null ? null : Number(f.limite)) && r.travado === !!f.travado);
  };
  const editar = (f, patch) => setRascunho((x) => ({ ...x, [f.code]: { ...daLinha(f), ...patch } }));

  const salvar = async (f) => {
    const r = daLinha(f);
    const limite = lerValor(r.limite);
    if (Number.isNaN(limite) || (limite != null && limite < 0)) return setAviso({ ok: false, texto: `${f.sigla}: o limite precisa ser um valor em reais (ex.: 15000 ou 15.000,00).` });
    if (r.travado && limite == null) return setAviso({ ok: false, texto: `${f.sigla}: para travar, informe o limite (use 0 para não deixar comprar em boleto).` });
    setSalvando(f.code);
    setAviso(null);
    try {
      const j = await apiJson(`${API}/${f.code}`, { method: 'PUT', body: { limite, travado: r.travado } });
      setAviso({ ok: true, texto: `${f.fantasia}: ${j.message}${limite != null ? ` — ${fmtBRL(limite)}` : ' — sem limite'}${r.travado && limite != null && f.emAberto > limite ? `. Atenção: ela já tem ${fmtBRL(f.emAberto)} em aberto, acima do limite — nenhuma venda em boleto passa até baixar.` : ''}` });
      setRascunho((x) => {
        const n = { ...x };
        delete n[f.code];
        return n;
      });
      await carregar(false);
    } catch (e) {
      setAviso({ ok: false, texto: `${f.sigla}: ${e.message}` });
    } finally {
      setSalvando(null);
    }
  };

  const r = d?.resumo;
  const th = 'px-2 py-1.5 text-left font-semibold';
  const thN = 'px-2 py-1.5 text-right font-semibold';
  const td = 'px-2 py-[3px]';
  const tdN = 'px-2 py-[3px] text-right tabular-nums';
  const pode = !!d?.podeAlterar && !d?.pendente;

  return (
    <div className="w-full flex flex-col items-stretch justify-start py-3 px-2" style={{ minHeight: ALTURA_MINIMA }}>
      <PageTitle title="Limite de Clientes" subtitle="Limite de compra em boleto das franquias: com a trava, o Faturamento e o Faturamento Brejinho só faturam dentro do limite" icon={LockKey} iconColor="text-indigo-600" />

      <div className="mb-3 flex flex-col bg-white p-3 rounded-lg shadow-md w-full border border-[#000638]/10" data-filtros>
        <div className="mb-2">
          <span className="text-lg font-bold text-[#000638] flex items-center gap-1">
            <Funnel size={18} weight="bold" />
            Filtros
          </span>
          <span className="text-xs text-gray-500 mt-1">Digite o limite, marque Travar e clique em Salvar na linha da franquia</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(240px,1.5fr)_220px_auto] gap-2">
          <div>
            <label className={labelCls}>Franquia (número, nome ou CNPJ)</label>
            <div className="relative">
              <MagnifyingGlass size={14} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
              <input data-busca className={`${inputCls} pl-7`} value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="ex.: 138, Belém ou 62.701.664" />
            </div>
          </div>
          <div>
            <label className={labelCls}>Mostrar</label>
            <select data-filtro className={inputCls} value={filtro} onChange={(e) => setFiltro(e.target.value)}>
              <option value="">Todas as franquias</option>
              <option value="aberto">Com boleto em aberto</option>
              <option value="travadas">Com limite travado</option>
              <option value="estouradas">Acima do limite</option>
              <option value="sem">Sem limite definido</option>
            </select>
          </div>
          <div className="flex items-end">
            <button type="button" data-atualizar onClick={() => carregar(true)} disabled={atualizando || carregando} className="flex items-center gap-1 bg-[#000638] text-white px-3 py-1 rounded-lg hover:bg-[#fe0000] disabled:opacity-50 disabled:cursor-not-allowed transition-colors h-7 text-xs font-bold shadow-md tracking-wide uppercase" title="Lê de novo o que cada franquia tem em aberto">
              {atualizando ? <Spinner size={12} className="animate-spin" /> : <ArrowsClockwise size={12} weight="bold" />}
              <span>{atualizando ? 'Atualizando…' : 'Atualizar em aberto'}</span>
            </button>
          </div>
        </div>
      </div>

      {d?.pendente && <div className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200" data-pendente>{d.pendente}</div>}
      {d?.avisoAntigo && <div className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">{d.avisoAntigo}</div>}
      {d && !d.podeAlterar && <div className="mb-2 rounded-lg bg-gray-100 px-3 py-2 text-xs text-gray-700 ring-1 ring-gray-200">Seu usuário só consulta: quem altera limite é o financeiro, o admin e o owner.</div>}
      {aviso && (
        <div data-aviso className={`mb-2 flex items-start justify-between gap-3 rounded-lg px-3 py-2 text-xs ring-1 ${aviso.ok ? 'bg-emerald-50 text-emerald-900 ring-emerald-200' : 'bg-rose-50 text-rose-900 ring-rose-200'}`}>
          <span>{aviso.texto}</span>
          <button type="button" className="rounded p-0.5 opacity-60 hover:opacity-100" onClick={() => setAviso(null)}>
            <X size={13} />
          </button>
        </div>
      )}
      {erro && <div className="mb-2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-900 ring-1 ring-rose-200" data-erro>{erro}</div>}
      {carregando && !d && (
        <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 bg-white py-10 text-xs text-gray-500">
          <Spinner size={14} className="animate-spin" /> Carregando as franquias…
        </div>
      )}

      {d && (
        <div className="overflow-hidden rounded-lg border border-[#000638]/10 bg-white shadow-md" data-resultado>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-gray-200 px-2.5 py-1.5 text-[11px] text-gray-600" data-total>
            <span>
              <b className="text-[#000638]">{linhas.length}</b> de {d.total} franquia(s)
            </span>
            <span className="text-gray-300">|</span>
            <span>
              <b className="text-[#000638]">{r.travadas}</b> com limite travado
            </span>
            <span>
              <b className={r.estouradas ? 'text-rose-700' : 'text-gray-600'}>{r.estouradas}</b> acima do limite
            </span>
            <span>
              em aberto <b className="text-[#000638]">{fmtBRL(r.emAberto)}</b> (a vencer {fmtBRL(r.aVencer)} · vencido <b className="text-rose-700">{fmtBRL(r.vencido)}</b>)
            </span>
            <span className="text-gray-400">sistema antigo lido em {fmtDataHora(d.antigoConferidoEm)}</span>
            {carregando && <Spinner size={13} className="animate-spin text-indigo-600" />}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-[11px] leading-tight" data-tabela>
              <thead className="bg-[#000638] text-[10px] uppercase tracking-wide text-white">
                <tr>
                  <th className={th}>Franquia</th>
                  <th className={th}>Nome</th>
                  <th className={th}>CNPJ</th>
                  <th className={th}>UF</th>
                  <th className={thN}>A vencer</th>
                  <th className={thN}>Vencido</th>
                  <th className={thN}>Em aberto</th>
                  <th className={thN}>Limite (R$)</th>
                  <th className={th}>Travar</th>
                  <th className={thN}>Disponível</th>
                  <th className={th}>Situação</th>
                  <th className={`${th} text-right`}>Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {linhas.map((f) => {
                  const v = daLinha(f);
                  const alterado = mudou(f);
                  const S = SITUACOES[f.situacao];
                  const parar = (e) => e.stopPropagation();
                  return (
                    <tr key={f.code} data-franquia={f.code} onClick={() => setAberto(f.code)} title="Ver os boletos em aberto e o histórico" className={`cursor-pointer text-gray-800 hover:bg-indigo-50 ${f.situacao === 'estourado' ? 'bg-rose-50/60' : alterado ? 'bg-amber-50/70' : ''}`}>
                      <td className={`${td} font-bold tabular-nums text-[#000638]`}>{f.sigla}</td>
                      <td className={`${td} max-w-[280px] truncate`} title={`${f.fantasia} · ${f.razao || ''}`}>
                        {f.fantasia.replace(/^F\s*\d+\s*[-–]\s*/i, '')}
                        {!/ativo/i.test(f.statusCadastro || '') || /inativ/i.test(f.statusCadastro || '') ? <span className="ml-1 text-[10px] text-gray-400">({f.statusCadastro})</span> : null}
                      </td>
                      <td className={`${td} tabular-nums text-gray-500`}>{fmtCnpj(f.cnpj)}</td>
                      <td className={td}>{f.uf || ''}</td>
                      <td className={tdN}>{f.aVencer ? fmtBRL(f.aVencer) : '—'}</td>
                      <td className={`${tdN} ${f.vencido > 0 ? 'font-semibold text-rose-700' : ''}`}>{f.vencido ? fmtBRL(f.vencido) : '—'}</td>
                      <td className={`${tdN} font-semibold`}>{f.emAberto ? fmtBRL(f.emAberto) : '—'}</td>
                      <td className={`${td} text-right`} onClick={parar}>
                        <input
                          data-limite
                          inputMode="decimal"
                          disabled={!pode}
                          value={v.limite}
                          onChange={(e) => editar(f, { limite: e.target.value })}
                          onKeyDown={(e) => e.key === 'Enter' && alterado && salvar(f)}
                          placeholder="sem limite"
                          className="mb-0 block h-5 w-28 rounded border border-[#000638]/30 bg-[#f8f9fb] px-1.5 text-right text-[11px] tabular-nums text-[#000638] placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#000638] disabled:opacity-60"
                        />
                      </td>
                      <td className={td} onClick={parar}>
                        <label className={`flex h-5 items-center gap-1 ${pode ? 'cursor-pointer' : 'opacity-60'}`} title="Com a trava, o faturamento em boleto só passa dentro do limite">
                          <input data-travar type="checkbox" className="mb-0 h-3.5 w-3.5" disabled={!pode} checked={v.travado} onChange={(e) => editar(f, { travado: e.target.checked })} />
                          {v.travado ? <LockKey size={12} weight="fill" className="text-[#000638]" /> : <LockKeyOpen size={12} className="text-gray-400" />}
                        </label>
                      </td>
                      <td className={`${tdN} ${f.disponivel != null && f.disponivel < 0 ? 'font-bold text-rose-700' : ''}`}>{f.disponivel == null ? '—' : fmtBRL(f.disponivel)}</td>
                      <td className={td}>
                        <Chip cls={S.cls}>{S.label}</Chip>
                      </td>
                      <td className={`${td} text-right`} onClick={parar}>
                        {alterado && (
                          <button type="button" data-salvar className={`${btnMini} bg-[#000638] text-white hover:bg-[#fe0000]`} disabled={salvando === f.code} onClick={() => salvar(f)}>
                            {salvando === f.code ? <Spinner size={11} className="animate-spin" /> : <FloppyDisk size={11} weight="bold" />} Salvar
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {!linhas.length && (
                  <tr>
                    <td colSpan={12} className="px-3 py-8 text-center text-xs text-gray-400">
                      Nenhuma franquia neste filtro.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {d && (
        <p className="mt-1.5 text-[10.5px] text-gray-400">
          Em aberto = boletos a vencer + vencidos (HeadCoach e sistema antigo). Com a trava, uma venda em boleto no Faturamento ou no Faturamento Brejinho só passa se em aberto + a venda couber no limite. Limite 0 travado = não compra em boleto. Franquia sem trava fatura como sempre.
        </p>
      )}

      {aberto && <DetalheLimite code={aberto} onFechar={() => setAberto(null)} />}
    </div>
  );
}
