// ============================================================================
// HEADCOACH › FINANCEIRO › FISCAL › REGISTRO FISCAL (Yago, 01/12/2026)
// Todas as notas fiscais emitidas pelo HeadCoach (NF-e e NFC-e): autorizadas,
// canceladas e as que pararam com erro — de uma loja, de várias ou de todas.
// Daqui dá para baixar todos os XML do filtro num .zip (uma pasta por loja),
// baixar o XML de uma nota, imprimir e AUTORIZAR a nota que deu erro.
// API: /api/hc/fiscal (exige login) — services/hcRegistroFiscal.js
// ============================================================================
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Scroll, MagnifyingGlass, Spinner, X, CaretLeft, CaretRight, CaretDown, DownloadSimple, FileArchive, Printer, CheckCircle, WarningCircle, Prohibit, Storefront, ArrowsClockwise, Copy } from '@phosphor-icons/react';
import PageTitle from '../components/ui/PageTitle';
import { apiJson, apiFetch } from '../utils/apiAuth';
import { imprimirDanfe } from '../utils/danfeAcoes';

const API = '/api/hc/fiscal';
const inputCls = 'mb-0 h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#000638]/30';
const labelCls = 'mb-1 block text-[10.5px] font-semibold uppercase tracking-wide text-gray-500';
const btn = 'inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11.5px] font-semibold disabled:opacity-50';

const fmtBRL = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtDataHora = (d) => (d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
const fmtDia = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
const so = (v) => String(v ?? '').replace(/\D/g, '');
const fmtDocumento = (v) => {
  const d = so(v);
  if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  return v || '';
};
const dia = (d = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Recife' }).format(d);
const inicioDoMes = (d = new Date()) => `${dia(d).slice(0, 8)}01`;
const mesPassado = () => {
  const [a, m] = dia().split('-').map(Number);
  const ini = new Date(Date.UTC(a, m - 2, 1, 12));
  const fim = new Date(Date.UTC(a, m - 1, 0, 12));
  return { de: ini.toISOString().slice(0, 10), ate: fim.toISOString().slice(0, 10) };
};

const SITUACOES = {
  autorizada: { label: 'Autorizadas', uma: 'autorizada', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200', icone: CheckCircle, cor: 'text-emerald-600' },
  cancelada: { label: 'Canceladas', uma: 'cancelada', cls: 'bg-gray-100 text-gray-600 ring-gray-300', icone: Prohibit, cor: 'text-gray-500' },
  erro: { label: 'Com erro', uma: 'com erro', cls: 'bg-rose-50 text-rose-700 ring-rose-200', icone: WarningCircle, cor: 'text-rose-600' },
};

const Chip = ({ cls, children }) => <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-bold ring-1 ${cls}`}>{children}</span>;

// baixa o arquivo que a API devolveu (XML ou .zip), com o nome que ela mandou
async function baixarArquivo(rota, nomePadrao, timeoutMs = 120000) {
  const r = await apiFetch(rota, { timeoutMs });
  if (!r.ok) {
    const j = await r.json().catch(() => null);
    throw new Error(j?.message || `Não consegui baixar (HTTP ${r.status})`);
  }
  const nome = (r.headers.get('Content-Disposition') || '').match(/filename="?([^";]+)"?/)?.[1] || nomePadrao;
  const total = Number(r.headers.get('X-Total-Notas')) || null;
  const url = URL.createObjectURL(await r.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return { nome, total };
}

// ─── Escolha das lojas (uma, várias ou todas) ────────────────────────────────
function SeletorLojas({ lojas, escolhidas, onChange }) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!aberto) return undefined;
    const fora = (e) => ref.current && !ref.current.contains(e.target) && setAberto(false);
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, [aberto]);
  const todas = escolhidas.length === 0;
  const rotulo = todas ? 'Todas as lojas' : escolhidas.length === 1 ? `${escolhidas[0]} · ${lojas.find((l) => l.code === escolhidas[0])?.nome || ''}` : `${escolhidas.length} lojas: ${escolhidas.join(', ')}`;
  const alternar = (c) => onChange(escolhidas.includes(c) ? escolhidas.filter((x) => x !== c) : [...escolhidas, c].sort((a, b) => a - b));
  return (
    <div className="relative" ref={ref}>
      <button type="button" data-lojas className={`${inputCls} flex items-center justify-between gap-2 text-left`} onClick={() => setAberto((v) => !v)}>
        <span className="truncate">
          <Storefront size={14} className="mr-1.5 inline text-indigo-600" />
          {rotulo}
        </span>
        <CaretDown size={12} className="shrink-0 text-gray-400" />
      </button>
      {aberto && (
        <div className="absolute left-0 right-0 z-30 mt-1 max-h-80 overflow-auto rounded-lg border border-gray-200 bg-white py-1 shadow-xl" data-lojas-lista>
          <label className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm font-semibold text-[#000638] hover:bg-indigo-50">
            <input type="checkbox" className="mb-0" checked={todas} onChange={() => onChange([])} /> Todas as lojas
          </label>
          <div className="my-1 border-t border-gray-100" />
          {lojas.map((l) => (
            <label key={l.code} className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm hover:bg-indigo-50" data-loja={l.code}>
              <input type="checkbox" className="mb-0" checked={escolhidas.includes(l.code)} onChange={() => alternar(l.code)} />
              <span className="w-8 shrink-0 font-semibold tabular-nums text-gray-500">{l.code}</span>
              <span className="truncate">{l.nome}</span>
              {l.uf && <span className="ml-auto text-[10.5px] text-gray-400">{l.uf}</span>}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Confirmação de autorizar a nota ─────────────────────────────────────────
function AutorizarModal({ nota, enviando, onConfirmar, onFechar }) {
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-3" onClick={() => !enviando && onFechar()}>
      <div className="w-full max-w-lg rounded-2xl bg-white p-4 shadow-2xl" onClick={(e) => e.stopPropagation()} data-modal-autorizar>
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-bold text-[#000638]">
            Autorizar a {nota.tipo} {nota.numero}/{nota.serie}?
          </h3>
          <button type="button" className="rounded p-1 text-gray-400 hover:bg-gray-100" onClick={onFechar} disabled={enviando}>
            <X size={16} />
          </button>
        </div>
        <dl className="mt-3 grid grid-cols-[110px_1fr] gap-x-3 gap-y-1.5 text-sm">
          <dt className="text-gray-500">Loja</dt>
          <dd className="font-semibold">
            {nota.empresa} · {nota.empresaNome}
          </dd>
          <dt className="text-gray-500">Transação</dt>
          <dd>
            nº {nota.vendaId} · {nota.origemNome} · {fmtDataHora(nota.emissao)}
          </dd>
          <dt className="text-gray-500">Cliente</dt>
          <dd>{nota.cliente?.nome || 'Consumidor não identificado'}</dd>
          <dt className="text-gray-500">Valor</dt>
          <dd className="font-bold text-[#000638]">{fmtBRL(nota.valor)}</dd>
          <dt className="text-gray-500">O que deu errado</dt>
          <dd className="text-rose-700">{nota.motivo}</dd>
        </dl>
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">
          A nota é enviada de verdade à SEFAZ agora, com o mesmo número. Se for autorizada, a transação sai de “em andamento” e passa a contar no caixa, no contas a receber e no ranking. Confira se essa venda realmente aconteceu antes de autorizar.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className={`${btn} h-9 bg-gray-100 text-gray-700 hover:bg-gray-200`} onClick={onFechar} disabled={enviando}>
            Voltar
          </button>
          <button type="button" data-confirmar-autorizar className={`${btn} h-9 bg-[#000638] px-4 text-white hover:bg-[#000638]/90`} onClick={onConfirmar} disabled={enviando}>
            {enviando ? <Spinner size={14} className="animate-spin" /> : <ArrowsClockwise size={14} weight="bold" />} {enviando ? 'Enviando à SEFAZ…' : 'Autorizar a nota'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function HcRegistroFiscal() {
  const [lojas, setLojas] = useState([]);
  const [empresas, setEmpresas] = useState([]); // vazio = todas as lojas
  const [de, setDe] = useState(inicioDoMes());
  const [ate, setAte] = useState(dia());
  const [situacao, setSituacao] = useState(''); // '' = todas
  const [modelo, setModelo] = useState('');
  const [busca, setBusca] = useState('');
  const [buscaAplicada, setBuscaAplicada] = useState('');
  const [pagina, setPagina] = useState(1);
  const [d, setD] = useState(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState(null); // { ok, texto }
  const [baixando, setBaixando] = useState(false);
  const [baixandoXml, setBaixandoXml] = useState(null);
  const [autorizar, setAutorizar] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const pedido = useRef(0);

  useEffect(() => {
    apiJson(`${API}/lojas`)
      .then((j) => setLojas(j.data || []))
      .catch((e) => setErro(e.message));
  }, []);

  // a busca digitada só vale depois de uma pausa (ou do Enter)
  useEffect(() => {
    const t = setTimeout(() => setBuscaAplicada(busca.trim()), 450);
    return () => clearTimeout(t);
  }, [busca]);

  const query = useCallback(
    (extra = {}) => {
      const p = new URLSearchParams();
      if (empresas.length) p.set('empresas', empresas.join(','));
      if (de) p.set('de', de);
      if (ate) p.set('ate', ate);
      if (situacao) p.set('situacao', situacao);
      if (modelo) p.set('modelo', modelo);
      if (buscaAplicada) p.set('busca', buscaAplicada);
      for (const [k, v] of Object.entries(extra)) if (v != null && v !== '') p.set(k, v);
      return p.toString();
    },
    [empresas, de, ate, situacao, modelo, buscaAplicada],
  );

  const carregar = useCallback(
    async (pg = 1) => {
      const meu = ++pedido.current;
      setCarregando(true);
      setErro('');
      try {
        const j = await apiJson(`${API}/notas?${query({ pagina: pg })}`);
        if (meu !== pedido.current) return;
        setD(j.data);
        setPagina(j.data.pagina);
      } catch (e) {
        if (meu === pedido.current) setErro(e.message);
      } finally {
        if (meu === pedido.current) setCarregando(false);
      }
    },
    [query],
  );
  useEffect(() => {
    carregar(1);
  }, [carregar]);

  const periodo = (a, b) => {
    setDe(a);
    setAte(b);
  };

  // quantas notas com XML o .zip leva no filtro atual (as com erro não têm XML válido)
  const noZip = useMemo(() => {
    if (!d) return 0;
    if (situacao === 'autorizada') return d.resumo.autorizadas.qtd;
    if (situacao === 'cancelada') return d.resumo.canceladas.qtd;
    return d.resumo.autorizadas.qtd + d.resumo.canceladas.qtd;
  }, [d, situacao]);

  const baixarZip = async () => {
    if (baixando || !noZip) return;
    setBaixando(true);
    setAviso(null);
    try {
      const r = await baixarArquivo(`${API}/xml.zip?${query()}`, 'xml-notas-fiscais.zip', 900000);
      setAviso({ ok: true, texto: `${r.total || noZip} XML baixados em ${r.nome} (uma pasta por loja, com a relação das notas em planilha).` });
    } catch (e) {
      setAviso({ ok: false, texto: e.name === 'AbortError' ? 'O download demorou demais e foi interrompido: tente um período menor ou menos lojas.' : e.message });
    } finally {
      setBaixando(false);
    }
  };

  const baixarXml = async (n) => {
    if (baixandoXml) return;
    setBaixandoXml(n.id);
    try {
      await baixarArquivo(`${API}/notas/${n.id}/xml`, `${n.chave || n.numero}.xml`);
    } catch (e) {
      setAviso({ ok: false, texto: e.message });
    } finally {
      setBaixandoXml(null);
    }
  };

  const confirmarAutorizar = async () => {
    if (!autorizar || enviando) return;
    setEnviando(true);
    setAviso(null);
    try {
      const j = await apiJson(`${API}/notas/${autorizar.id}/autorizar`, { method: 'POST', body: {}, timeoutMs: 240000 });
      setAviso({ ok: !!j.data?.ok, texto: j.data?.mensagem || j.message });
    } catch (e) {
      setAviso({ ok: false, texto: `A nota não saiu: ${e.message}` });
    } finally {
      setEnviando(false);
      setAutorizar(null);
      carregar(pagina);
    }
  };

  const r = d?.resumo;
  const foraDoPeriodo = d ? d.paraAutorizarNoTotal - r.erro.paraAutorizar : 0;
  const cards = [
    { k: '', label: 'Todas as notas', qtd: r ? r.autorizadas.qtd + r.canceladas.qtd + r.erro.qtd : 0, valor: null, icone: Scroll, cor: 'text-indigo-600' },
    { k: 'autorizada', label: 'Autorizadas', qtd: r?.autorizadas.qtd || 0, valor: r?.autorizadas.valor, icone: CheckCircle, cor: 'text-emerald-600' },
    { k: 'cancelada', label: 'Canceladas', qtd: r?.canceladas.qtd || 0, valor: r?.canceladas.valor, icone: Prohibit, cor: 'text-gray-500' },
    { k: 'erro', label: 'Com erro', qtd: r?.erro.qtd || 0, valor: null, extra: r?.erro.paraAutorizar ? `${r.erro.paraAutorizar} esperando autorização` : r?.erro.qtd ? 'nenhuma esperando autorização' : null, icone: WarningCircle, cor: 'text-rose-600' },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl p-3 lg:p-4">
      <PageTitle title="Registro Fiscal" subtitle="Todas as notas fiscais emitidas pelo HeadCoach, por loja: autorizadas, canceladas e as que pararam com erro. Baixe os XML e autorize a nota que não saiu." icon={Scroll} iconColor="text-indigo-600" />

      {/* filtros */}
      <div className="mt-3 rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(220px,1.3fr)_150px_150px_130px_minmax(200px,1fr)]">
          <div>
            <label className={labelCls}>Loja</label>
            <SeletorLojas lojas={lojas} escolhidas={empresas} onChange={setEmpresas} />
          </div>
          <div>
            <label className={labelCls}>De</label>
            <input type="date" data-de className={inputCls} value={de} onChange={(e) => setDe(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Até</label>
            <input type="date" data-ate className={inputCls} value={ate} onChange={(e) => setAte(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Tipo</label>
            <select data-modelo className={inputCls} value={modelo} onChange={(e) => setModelo(e.target.value)}>
              <option value="">NF-e e NFC-e</option>
              <option value="55">Só NF-e</option>
              <option value="65">Só NFC-e</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Número, chave, cliente ou transação</label>
            <div className="relative">
              <MagnifyingGlass size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input data-busca className={`${inputCls} pl-9 pr-8`} value={busca} onChange={(e) => setBusca(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && setBuscaAplicada(busca.trim())} placeholder="ex.: 107, nome ou CPF" />
              {busca && (
                <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 hover:bg-gray-100" onClick={() => setBusca('')} title="Limpar">
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-gray-500">Período:</span>
          {[
            ['Hoje', () => periodo(dia(), dia())],
            ['Este mês', () => periodo(inicioDoMes(), dia())],
            ['Mês passado', () => { const m = mesPassado(); periodo(m.de, m.ate); }],
            ['Tudo', () => periodo('', '')],
          ].map(([rot, fn]) => (
            <button key={rot} type="button" onClick={fn} className="rounded-full bg-gray-100 px-2.5 py-1 text-[11px] font-semibold text-gray-700 hover:bg-indigo-100 hover:text-indigo-800">
              {rot}
            </button>
          ))}
          <button
            type="button"
            data-baixar-zip
            onClick={baixarZip}
            disabled={baixando || !noZip}
            className={`${btn} ml-auto h-9 bg-[#000638] px-3.5 text-white hover:bg-[#000638]/90`}
            title="Baixa num arquivo .zip os XML de todas as notas autorizadas e canceladas deste filtro, com uma pasta por loja"
          >
            {baixando ? <Spinner size={14} className="animate-spin" /> : <FileArchive size={15} weight="bold" />} {baixando ? 'Montando o arquivo…' : `Baixar todos os XML (${noZip})`}
          </button>
        </div>
      </div>

      {aviso && (
        <div data-aviso className={`mt-3 flex items-start justify-between gap-3 rounded-xl px-3 py-2.5 text-sm ring-1 ${aviso.ok ? 'bg-emerald-50 text-emerald-900 ring-emerald-200' : 'bg-rose-50 text-rose-900 ring-rose-200'}`}>
          <span>{aviso.texto}</span>
          <button type="button" className="rounded p-0.5 opacity-60 hover:opacity-100" onClick={() => setAviso(null)}>
            <X size={14} />
          </button>
        </div>
      )}
      {erro && <div className="mt-3 rounded-xl bg-rose-50 px-3 py-2.5 text-sm text-rose-900 ring-1 ring-rose-200">{erro}</div>}
      {foraDoPeriodo > 0 && (
        <div data-fora-do-periodo className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-sm text-amber-900 ring-1 ring-amber-200">
          <span>
            <b>{foraDoPeriodo} nota(s) esperando autorização</b> fora deste período.
          </span>
          <button
            type="button"
            className={`${btn} bg-amber-600 text-white hover:bg-amber-700`}
            onClick={() => {
              periodo('', '');
              setSituacao('erro');
            }}
          >
            Ver todas as notas com erro
          </button>
        </div>
      )}

      {/* situação */}
      <div className="mt-3 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {cards.map((c) => {
          const Icone = c.icone;
          const ativo = situacao === c.k;
          return (
            <button key={c.k || 'todas'} type="button" data-card={c.k || 'todas'} onClick={() => setSituacao(c.k)} className={`rounded-xl border bg-white p-3 text-left shadow-sm transition ${ativo ? 'border-[#000638] ring-2 ring-[#000638]/20' : 'border-gray-200 hover:border-indigo-300'}`}>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                <Icone size={14} weight="fill" className={c.cor} /> {c.label}
              </div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-[#000638]">{c.qtd}</div>
              <div className="text-xs text-gray-500">{c.valor != null ? fmtBRL(c.valor) : c.extra || ' '}</div>
            </button>
          );
        })}
      </div>

      {/* por loja */}
      {d && d.porLoja.length > 1 && (
        <div className="mt-3 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm" data-por-loja>
          <div className="border-b border-gray-100 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-gray-500">Por loja · clique para ver só as notas dela</div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 text-[10.5px] uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-3 py-1.5 text-left">Loja</th>
                  <th className="px-3 py-1.5 text-right">Autorizadas</th>
                  <th className="px-3 py-1.5 text-right">Valor autorizado</th>
                  <th className="px-3 py-1.5 text-right">Canceladas</th>
                  <th className="px-3 py-1.5 text-right">Valor cancelado</th>
                  <th className="px-3 py-1.5 text-right">Com erro</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {d.porLoja.map((l) => (
                  <tr key={l.empresa} data-resumo-loja={l.empresa} className="cursor-pointer hover:bg-indigo-50/60" onClick={() => setEmpresas([l.empresa])}>
                    <td className="px-3 py-1.5">
                      <b className="tabular-nums text-[#000638]">{l.empresa}</b> · {l.nome}
                    </td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{l.autorizadas.qtd}</td>
                    <td className="px-3 py-1.5 text-right font-semibold tabular-nums">{fmtBRL(l.autorizadas.valor)}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums text-gray-500">{l.canceladas.qtd}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums text-gray-500">{fmtBRL(l.canceladas.valor)}</td>
                    <td className={`px-3 py-1.5 text-right tabular-nums ${l.erro.paraAutorizar ? 'font-bold text-rose-700' : 'text-gray-400'}`}>
                      {l.erro.qtd}
                      {l.erro.paraAutorizar ? ` (${l.erro.paraAutorizar} para autorizar)` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* notas */}
      <div className="mt-3 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 px-3 py-2">
          <div className="text-xs text-gray-600" data-total>
            {carregando && !d ? 'Carregando…' : d ? (
              <>
                <b className="text-[#000638]">{d.total}</b> nota(s){situacao ? ` ${SITUACOES[situacao].uma}${d.total === 1 ? '' : 's'}` : ''} · {fmtBRL(d.valorTotal)}
                {empresas.length ? '' : ' · todas as lojas'}
                {de || ate ? ` · ${de ? fmtDia(de) : 'início'} a ${ate ? fmtDia(ate) : 'hoje'}` : ' · todo o histórico'}
              </>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            {carregando && <Spinner size={14} className="animate-spin text-indigo-600" />}
            {d && d.paginas > 1 && (
              <div className="flex items-center gap-1 text-xs text-gray-600">
                <button type="button" className="rounded p-1 hover:bg-gray-100 disabled:opacity-30" disabled={pagina <= 1 || carregando} onClick={() => carregar(pagina - 1)}>
                  <CaretLeft size={14} />
                </button>
                página {pagina} de {d.paginas}
                <button type="button" className="rounded p-1 hover:bg-gray-100 disabled:opacity-30" disabled={pagina >= d.paginas || carregando} onClick={() => carregar(pagina + 1)}>
                  <CaretRight size={14} />
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-gray-50 text-[10.5px] uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-3 py-2 text-left">Loja</th>
                <th className="px-3 py-2 text-left">Nota</th>
                <th className="px-3 py-2 text-left">Emissão</th>
                <th className="px-3 py-2 text-left">Cliente</th>
                <th className="px-3 py-2 text-left">Origem</th>
                <th className="px-3 py-2 text-right">Valor</th>
                <th className="px-3 py-2 text-left">Situação</th>
                <th className="px-3 py-2 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {d?.notas.map((n) => {
                const S = SITUACOES[n.situacao];
                return (
                  <tr key={n.id} data-nota={n.id} data-situacao={n.situacao} className={`align-top ${n.situacao === 'cancelada' ? 'text-gray-400' : ''} ${n.podeAutorizar ? 'bg-rose-50/40' : ''}`}>
                    <td className="whitespace-nowrap px-3 py-2">
                      <b className="tabular-nums text-[#000638]">{n.empresa}</b>
                      <div className="max-w-[150px] truncate text-[10.5px] text-gray-500">{n.empresaNome}</div>
                    </td>
                    <td className="px-3 py-2">
                      <b className={n.situacao === 'cancelada' ? '' : 'text-[#000638]'}>
                        {n.tipo} {n.numero}/{n.serie}
                      </b>
                      <div className="text-[10.5px] text-gray-500">transação nº {n.vendaId}</div>
                      {n.chave && (
                        <div className="mt-0.5 flex items-center font-mono text-[10px] text-gray-400" title="Chave de acesso">
                          <span className="max-w-[230px] truncate">{n.chave}</span>
                          <button type="button" className="ml-1 rounded p-0.5 hover:bg-gray-100 hover:text-gray-600" title="Copiar a chave" onClick={() => navigator.clipboard?.writeText(n.chave)}>
                            <Copy size={11} />
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 tabular-nums">{fmtDataHora(n.emissao)}</td>
                    <td className="px-3 py-2">
                      <div className="max-w-[220px] truncate">{n.cliente.nome || 'Consumidor não identificado'}</div>
                      <div className="text-[10.5px] text-gray-500">{[n.cliente.code, fmtDocumento(n.cliente.documento)].filter(Boolean).join(' · ')}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-gray-600">{n.origemNome}</td>
                    <td className={`whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums ${n.situacao === 'cancelada' ? 'line-through' : ''}`}>{fmtBRL(n.valor)}</td>
                    <td className="px-3 py-2">
                      <Chip cls={S.cls}>{S.uma}</Chip>
                      {n.situacao === 'erro' && (
                        <div className="mt-1 max-w-[300px] text-[11px] text-rose-700" data-motivo>
                          {n.motivo}
                          {n.porQueNao && <div className="mt-0.5 text-gray-500">{n.porQueNao}</div>}
                        </div>
                      )}
                      {n.situacao === 'cancelada' && (
                        <div className="mt-1 max-w-[300px] text-[11px] text-gray-500">
                          em {fmtDataHora(n.canceladaEm)}
                          {n.cancelJustificativa ? ` · ${n.cancelJustificativa}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {n.podeAutorizar && (
                          <button type="button" data-autorizar className={`${btn} bg-[#000638] text-white hover:bg-[#000638]/90`} onClick={() => setAutorizar(n)} title="Envia de novo à SEFAZ a nota desta transação, com o mesmo número">
                            <ArrowsClockwise size={13} weight="bold" /> Autorizar
                          </button>
                        )}
                        {n.temXml && (
                          <>
                            <button type="button" data-xml className={`${btn} bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200 hover:bg-indigo-100`} onClick={() => baixarXml(n)} disabled={baixandoXml === n.id} title="Baixar o XML desta nota">
                              {baixandoXml === n.id ? <Spinner size={13} className="animate-spin" /> : <DownloadSimple size={13} weight="bold" />} XML
                            </button>
                            <button type="button" className={`${btn} bg-gray-100 text-gray-700 hover:bg-gray-200`} onClick={() => imprimirDanfe(n.id, { cancelada: n.situacao === 'cancelada' }).catch((e) => setAviso({ ok: false, texto: e.message }))} title="Imprimir a nota">
                              <Printer size={13} /> Imprimir
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {d && !d.notas.length && (
                <tr>
                  <td colSpan={8} className="px-3 py-10 text-center text-sm text-gray-400">
                    Nenhuma nota neste filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <p className="mt-2 text-[11px] text-gray-400">Só as notas de produção aparecem aqui (as de homologação são testes, sem valor fiscal). O .zip leva as autorizadas e as canceladas; nota com erro não tem XML válido.</p>

      {autorizar && <AutorizarModal nota={autorizar} enviando={enviando} onConfirmar={confirmarAutorizar} onFechar={() => !enviando && setAutorizar(null)} />}
    </div>
  );
}
