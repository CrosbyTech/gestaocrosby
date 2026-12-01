// ============================================================================
// HEADCOACH › FINANCEIRO › FISCAL › REGISTRO FISCAL (Yago, 01/12/2026)
// Todas as notas fiscais emitidas pelo HeadCoach (NF-e e NFC-e): autorizadas,
// canceladas e as que pararam com erro — de uma loja, de várias ou de todas.
// Os dados só carregam ao clicar em BUSCAR. Clicar na nota abre os detalhes.
// Daqui dá para baixar todos os XML do filtro num .zip (uma pasta por loja),
// baixar o XML de uma nota, imprimir e AUTORIZAR a nota que deu erro.
// API: /api/hc/fiscal (exige login) — services/hcRegistroFiscal.js
// ============================================================================
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Scroll, MagnifyingGlass, Spinner, X, CaretLeft, CaretRight, DownloadSimple, FileArchive, Printer, ArrowsClockwise, Copy, Funnel, CheckCircle } from '@phosphor-icons/react';
import PageTitle from '../components/ui/PageTitle';
import FiltroEmpresa from '../components/FiltroEmpresa';
import { apiJson, apiFetch } from '../utils/apiAuth';
import { imprimirDanfe } from '../utils/danfeAcoes';

const API = '/api/hc/fiscal';
// padrão dos filtros do projeto (Contas a Receber, Consulta de NFs…)
const labelCls = 'block text-xs font-semibold mb-0.5 text-[#000638]';
const inputCls = 'mb-0 border border-[#000638]/30 rounded-lg px-2 py-1.5 w-full focus:outline-none focus:ring-2 focus:ring-[#000638] bg-[#f8f9fb] text-[#000638] placeholder:text-gray-400 text-xs';
// a página nunca fica mais baixa que a lista do filtro de empresas: a área da aba acompanha o conteúdo e,
// com a página curta (antes de buscar), a lista aberta era cortada na altura (Yago, 01/12/2026)
const ALTURA_MINIMA = 'max(600px, calc(100vh - 130px))';
const btnMini = 'inline-flex h-5 items-center gap-1 rounded px-1.5 text-[10px] font-semibold disabled:opacity-50';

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
const fmtChave = (c) => String(c || '').replace(/(\d{4})(?=\d)/g, '$1 ');
const dia = (d = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Recife' }).format(d);
const inicioDoMes = (d = new Date()) => `${dia(d).slice(0, 8)}01`;

const SITUACOES = {
  autorizada: { uma: 'autorizada', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  cancelada: { uma: 'cancelada', cls: 'bg-gray-100 text-gray-600 ring-gray-300' },
  erro: { uma: 'com erro', cls: 'bg-rose-50 text-rose-700 ring-rose-200' },
};
const MOVIMENTOS = {
  saida: { label: 'saída', cls: 'bg-sky-50 text-sky-700 ring-sky-200' },
  entrada: { label: 'entrada', cls: 'bg-purple-50 text-purple-700 ring-purple-200' },
};
const Chip = ({ cls, children }) => <span className={`inline-flex items-center rounded-full px-1.5 py-px text-[10px] font-bold ring-1 ${cls}`}>{children}</span>;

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

// ─── Confirmação de autorizar a nota ─────────────────────────────────────────
function AutorizarModal({ nota, enviando, onConfirmar, onFechar }) {
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-3" onClick={() => !enviando && onFechar()}>
      <div className="w-full max-w-lg rounded-xl bg-white p-4 shadow-2xl" onClick={(e) => e.stopPropagation()} data-modal-autorizar>
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-sm font-bold text-[#000638]">
            Autorizar a {nota.tipo} {nota.numero}/{nota.serie}?
          </h3>
          <button type="button" className="rounded p-1 text-gray-400 hover:bg-gray-100" onClick={onFechar} disabled={enviando}>
            <X size={15} />
          </button>
        </div>
        <dl className="mt-3 grid grid-cols-[110px_1fr] gap-x-3 gap-y-1 text-xs">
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
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-900 ring-1 ring-amber-200">
          A nota é enviada de verdade à SEFAZ agora, com o mesmo número. Se for autorizada, a transação sai de “em andamento” e passa a contar no caixa, no contas a receber e no ranking. Confira se essa venda realmente aconteceu antes de autorizar.
        </p>
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" className="h-7 rounded-lg bg-gray-100 px-3 text-xs font-semibold text-gray-700 hover:bg-gray-200 disabled:opacity-50" onClick={onFechar} disabled={enviando}>
            Voltar
          </button>
          <button type="button" data-confirmar-autorizar className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#000638] px-3 text-xs font-semibold text-white hover:bg-[#fe0000] disabled:opacity-50" onClick={onConfirmar} disabled={enviando}>
            {enviando ? <Spinner size={12} className="animate-spin" /> : <ArrowsClockwise size={12} weight="bold" />} {enviando ? 'Enviando à SEFAZ…' : 'Autorizar a nota'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Detalhes da nota ────────────────────────────────────────────────────────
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

function DetalheNota({ id, onFechar, onAutorizar, onXml, onImprimir, versao }) {
  const [d, setD] = useState(null);
  const [erro, setErro] = useState('');
  useEffect(() => {
    let vivo = true;
    setErro('');
    apiJson(`${API}/notas/${id}`)
      .then((j) => vivo && setD(j.data))
      .catch((e) => vivo && setErro(e.message));
    return () => {
      vivo = false;
    };
  }, [id, versao]);
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onFechar();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onFechar]);
  const S = d ? SITUACOES[d.situacao] : null;
  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/40 p-3" onClick={onFechar}>
      <div className="my-4 w-full max-w-4xl rounded-xl bg-gray-50 shadow-2xl" onClick={(e) => e.stopPropagation()} data-detalhe-nota>
        <div className="flex items-center justify-between gap-3 rounded-t-xl border-b border-gray-200 bg-white px-3 py-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-[#000638]">{d ? `${d.tipo} ${d.numero}/${d.serie}` : 'Nota fiscal'}</h3>
            {S && <Chip cls={S.cls}>{S.uma}</Chip>}
            {d && <Chip cls={MOVIMENTOS[d.movimento].cls}>{MOVIMENTOS[d.movimento].label}</Chip>}
            {d && <span className="text-xs text-gray-500">{d.empresa} · {d.empresaNome}</span>}
            {d && <span className="text-sm font-bold tabular-nums text-[#000638]">{fmtBRL(d.valores.total ?? d.valor)}</span>}
          </div>
          <div className="flex items-center gap-1.5">
            {d?.podeAutorizar && (
              <button type="button" className={`${btnMini} h-7 bg-[#000638] px-2 text-white hover:bg-[#fe0000]`} onClick={() => onAutorizar(d)}>
                <ArrowsClockwise size={12} weight="bold" /> Autorizar
              </button>
            )}
            {d?.temXml && (
              <>
                <button type="button" className={`${btnMini} h-7 bg-indigo-50 px-2 text-indigo-800 ring-1 ring-indigo-200 hover:bg-indigo-100`} onClick={() => onXml(d)}>
                  <DownloadSimple size={12} weight="bold" /> XML
                </button>
                <button type="button" className={`${btnMini} h-7 bg-gray-100 px-2 text-gray-700 hover:bg-gray-200`} onClick={() => onImprimir(d)}>
                  <Printer size={12} /> Imprimir
                </button>
              </>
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
              <Spinner size={14} className="animate-spin" /> Carregando a nota…
            </div>
          )}
          {d && (
            <>
              {d.situacao === 'erro' && (
                <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-900 ring-1 ring-rose-200" data-detalhe-motivo>
                  <b>A nota não foi autorizada:</b> {d.motivo}
                  {d.porQueNao && <div className="mt-0.5 text-gray-600">{d.porQueNao}</div>}
                </div>
              )}
              {d.remessa?.situacao === 'pendente' && (
                <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-300" data-detalhe-pendente>
                  <b>PENDENTE DE RECEBIMENTO.</b> A loja de destino{d.remessa.destino ? ` (${d.remessa.destino} · ${d.remessa.destinoNome || d.cliente?.nome || ''})` : ''} ainda não deu entrada desta nota no Recebimento de Transferência
                  {d.remessa.dias != null ? (d.remessa.dias === 0 ? ' (emitida hoje).' : ` (emitida há ${d.remessa.dias} dia${d.remessa.dias === 1 ? '' : 's'}).`) : '.'}
                </div>
              )}
              {d.remessa?.situacao === 'recebida' && (
                <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-900 ring-1 ring-emerald-200">
                  Recebida pela loja de destino{d.remessa.destino ? ` (${d.remessa.destino}${d.remessa.destinoNome ? ` · ${d.remessa.destinoNome}` : ''})` : ''} em {fmtDataHora(d.remessa.recebidaEm)} por {d.remessa.recebidaPor || '—'}
                  {d.remessa.divergencia ? ' · com divergência na conferência' : ''}.
                </div>
              )}
              {d.deTerceiros && d.entrada && (
                <div className="rounded-lg bg-purple-50 px-3 py-2 text-xs text-purple-900 ring-1 ring-purple-200" data-detalhe-entrada>
                  <b>Entrada de transferência.</b> Esta é a nota que a loja de origem ({d.entrada.emitente.code ? `${d.entrada.emitente.code} · ` : ''}
                  {d.entrada.emitente.nome || fmtDocumento(d.entrada.emitente.cnpj)}) emitiu, lançada como <b>entrada</b> na loja {d.entrada.loja.code} · {d.entrada.loja.nome} pela operação{' '}
                  <b>
                    {d.entrada.operacao} - {d.entrada.operacaoNome}
                  </b>{' '}
                  (CFOP {d.entrada.cfop}). Nenhuma nota nova foi emitida.
                  {d.entrada.recebimento && (
                    <span className="mt-0.5 block text-purple-800">
                      Mercadoria conferida por {d.entrada.recebimento.por || '—'} em {fmtDataHora(d.entrada.recebimento.em)}: {d.entrada.recebimento.recebido} de {d.entrada.recebimento.esperado} peça(s)
                      {d.entrada.recebimento.faltando > 0 ? ` · faltaram ${d.entrada.recebimento.faltando}` : ''}
                      {d.entrada.recebimento.deFora > 0 ? ` · ${d.entrada.recebimento.deFora} de fora` : ''}
                    </span>
                  )}
                </div>
              )}
              {d.situacao === 'cancelada' && (
                <div className="rounded-lg bg-gray-100 px-3 py-2 text-xs text-gray-700 ring-1 ring-gray-300">
                  <b>Cancelada em {fmtDataHora(d.canceladaEm)}</b>
                  {d.cancelJustificativa ? ` · ${d.cancelJustificativa}` : ''}
                  {d.cancelProtocolo ? ` · protocolo ${d.cancelProtocolo}` : ''}
                </div>
              )}
              <Bloco titulo="Nota fiscal">
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 md:grid-cols-4">
                  <Campo rotulo="Tipo">
                    {d.tipo} (modelo {d.modelo}) · nota de <b>{MOVIMENTOS[d.movimento].label}</b>
                  </Campo>
                  <Campo rotulo="Número / série">
                    {d.numero} / {d.serie}
                  </Campo>
                  <Campo rotulo={d.deTerceiros ? 'Emissão da nota (origem)' : 'Emissão'}>{fmtDataHora(d.deTerceiros ? d.entrada?.emissaoDaNota : d.emissao)}</Campo>
                  <Campo rotulo="Autorização">{d.autorizadaEm ? fmtDataHora(d.autorizadaEm) : '—'}</Campo>
                  <Campo rotulo="Protocolo">{d.protocolo}</Campo>
                  <Campo rotulo="Ambiente">{d.ambiente}</Campo>
                  <div className="col-span-2">
                    <Campo rotulo="Natureza da operação">{d.naturezaOperacao}</Campo>
                  </div>
                  <div className="col-span-2 md:col-span-4">
                    <Campo rotulo="Chave de acesso">
                      {d.chave ? (
                        <span className="font-mono text-[11px]">
                          {fmtChave(d.chave)}
                          <button type="button" className="ml-1 rounded p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600" title="Copiar a chave" onClick={() => navigator.clipboard?.writeText(d.chave)}>
                            <Copy size={11} />
                          </button>
                        </span>
                      ) : null}
                    </Campo>
                  </div>
                </div>
              </Bloco>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                <Bloco titulo="Emitente">
                  <div className="space-y-1.5">
                    <Campo rotulo={d.deTerceiros ? 'Loja de origem' : 'Loja'}>{d.deTerceiros ? `${d.entrada?.emitente.code ? `${d.entrada.emitente.code} · ` : ''}${d.entrada?.emitente.nome || '—'}` : `${d.empresa} · ${d.empresaNome}`}</Campo>
                    <Campo rotulo="CNPJ">{fmtDocumento(d.cnpjEmitente)}</Campo>
                  </div>
                </Bloco>
                <Bloco titulo="Destinatário">
                  <div className="space-y-1.5">
                    {d.deTerceiros ? (
                      <>
                        <Campo rotulo="Loja que recebeu">
                          {d.entrada?.loja.code} · {d.entrada?.loja.nome}
                        </Campo>
                        <Campo rotulo="CNPJ">{fmtDocumento(d.entrada?.loja.cnpj) || '—'}</Campo>
                      </>
                    ) : (
                      <>
                        <Campo rotulo="Cliente">{d.cliente.nome ? `${d.cliente.code ? `${d.cliente.code} · ` : ''}${d.cliente.nome}` : 'Consumidor não identificado'}</Campo>
                        <Campo rotulo="CPF / CNPJ">{fmtDocumento(d.cliente.documento) || '—'}</Campo>
                      </>
                    )}
                    {d.destinatarioEndereco && <Campo rotulo="Endereço">{d.destinatarioEndereco}</Campo>}
                  </div>
                </Bloco>
                <Bloco titulo="Transação">
                  <div className="space-y-1.5">
                    <Campo rotulo="Número · origem">
                      nº {d.transacao.numero} · {d.origemNome}
                      {d.operacao ? ` · operação ${d.operacao}` : ''}
                    </Campo>
                    <Campo rotulo={d.deTerceiros ? 'Entrada lançada por' : 'Vendedor'}>{d.vendedor}</Campo>
                    <Campo rotulo="Lançada em">
                      {fmtDataHora(d.transacao.criadaEm)}
                      {d.transacao.criadaPor ? ` · ${d.transacao.criadaPor}` : ''}
                    </Campo>
                  </div>
                </Bloco>
              </div>
              <Bloco titulo={`Peças · ${d.itens.reduce((s, i) => s + i.quantidade, 0)}`}>
                <div className="overflow-x-auto">
                  <table className="w-full whitespace-nowrap text-[11px]">
                    <thead className="text-[10px] uppercase tracking-wide text-gray-500">
                      <tr className="border-b border-gray-200">
                        <th className="py-1 pr-2 text-left">#</th>
                        <th className="py-1 pr-2 text-left">Código</th>
                        <th className="py-1 pr-2 text-left">Produto</th>
                        <th className="py-1 pr-2 text-left">NCM</th>
                        <th className="py-1 pr-2 text-left">CFOP</th>
                        <th className="py-1 pr-2 text-right">Qtd</th>
                        <th className="py-1 pr-2 text-right">Unitário</th>
                        <th className="py-1 pr-2 text-right">Desc. unit.</th>
                        <th className="py-1 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {d.itens.map((i) => (
                        <tr key={i.seq}>
                          <td className="py-1 pr-2 text-gray-400">{i.seq}</td>
                          <td className="py-1 pr-2 tabular-nums">{i.codigo}</td>
                          <td className="max-w-[320px] truncate py-1 pr-2" title={i.nome}>{i.nome}</td>
                          <td className={`py-1 pr-2 tabular-nums ${i.ncm ? '' : 'font-bold text-rose-600'}`}>{i.ncm || 'sem NCM'}</td>
                          <td className="py-1 pr-2 tabular-nums">{i.cfop || '—'}</td>
                          <td className="py-1 pr-2 text-right tabular-nums">{i.quantidade}</td>
                          <td className="py-1 pr-2 text-right tabular-nums">{fmtBRL(i.valorUnit)}</td>
                          <td className="py-1 pr-2 text-right tabular-nums text-gray-500">{i.descontoUnit ? fmtBRL(i.descontoUnit) : '—'}</td>
                          <td className="py-1 text-right font-semibold tabular-nums">{fmtBRL(i.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Bloco>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                <Bloco titulo="Valores e impostos">
                  <div className="grid grid-cols-4 gap-x-3 gap-y-1.5">
                    <Campo rotulo="Produtos">{fmtBRL(d.valores.produtos)}</Campo>
                    <Campo rotulo="Desconto">{fmtBRL(d.valores.desconto)}</Campo>
                    <Campo rotulo="Frete">{fmtBRL(d.valores.frete)}</Campo>
                    <Campo rotulo="Total da nota">
                      <b>{fmtBRL(d.valores.total)}</b>
                    </Campo>
                    <Campo rotulo="Base do ICMS">{d.valores.baseIcms != null ? fmtBRL(d.valores.baseIcms) : '—'}</Campo>
                    <Campo rotulo="ICMS">{d.valores.icms != null ? fmtBRL(d.valores.icms) : '—'}</Campo>
                    <Campo rotulo="PIS">{d.valores.pis != null ? fmtBRL(d.valores.pis) : '—'}</Campo>
                    <Campo rotulo="COFINS">{d.valores.cofins != null ? fmtBRL(d.valores.cofins) : '—'}</Campo>
                  </div>
                </Bloco>
                <Bloco titulo="Pagamento">
                  {d.pagamentos.length ? (
                    <ul className="space-y-1 text-xs">
                      {d.pagamentos.map((p, i) => (
                        <li key={i} className="flex items-baseline justify-between gap-2">
                          <span>
                            {p.formaNome}
                            {p.parcelas > 1 ? ` · ${p.parcelas}x` : ''}
                            {p.bandeira ? ` · ${p.bandeira}` : ''}
                            <span className="text-[10.5px] text-gray-500">
                              {p.nsu ? ` · NSU ${p.nsu}` : ''}
                              {p.autorizacao ? ` · aut ${p.autorizacao}` : ''}
                              {p.troco ? ` · troco ${fmtBRL(p.troco)}` : ''}
                            </span>
                          </span>
                          <b className="tabular-nums">{fmtBRL(p.valor)}</b>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-gray-400">Sem pagamento registrado.</p>
                  )}
                </Bloco>
              </div>
              {d.informacoesComplementares && (
                <Bloco titulo="Informações complementares">
                  <p className="break-words text-[11px] text-gray-700">{d.informacoesComplementares}</p>
                </Bloco>
              )}
              {d.outrasTentativas.length > 0 && (
                <Bloco titulo="Outras tentativas de nota desta transação">
                  <ul className="space-y-1 text-[11px]">
                    {d.outrasTentativas.map((o) => (
                      <li key={o.id}>
                        <b>
                          {o.tipo} {o.numero}/{o.serie}
                        </b>{' '}
                        <Chip cls={SITUACOES[o.situacao].cls}>{SITUACOES[o.situacao].uma}</Chip> <span className="text-gray-500">{fmtDataHora(o.em)}</span>
                        {o.situacao === 'erro' && o.motivo ? <span className="text-rose-700"> · {o.motivo}</span> : null}
                      </li>
                    ))}
                  </ul>
                </Bloco>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function HcRegistroFiscal() {
  const [lojas, setLojas] = useState(null); // lojas que emitem nota pelo HeadCoach (as que o usuário enxerga)
  const [empresasSelecionadas, setEmpresasSelecionadas] = useState([]);
  const [de, setDe] = useState(inicioDoMes());
  const [ate, setAte] = useState(dia());
  const [situacao, setSituacao] = useState(''); // '' = todas
  const [modelo, setModelo] = useState('');
  const [movimento, setMovimento] = useState(''); // '' = entrada e saída
  const [recebimento, setRecebimento] = useState(''); // '' = todas; pendente = remessa que a loja de destino ainda não recebeu
  const [busca, setBusca] = useState('');
  const [consulta, setConsulta] = useState(null); // o filtro da última busca (paginação, .zip e recarga usam ele)
  const [d, setD] = useState(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState(null); // { ok, texto }
  const [baixando, setBaixando] = useState(false);
  const [baixandoXml, setBaixandoXml] = useState(null);
  const [aberta, setAberta] = useState(null);
  const [versaoDetalhe, setVersaoDetalhe] = useState(0);
  const [autorizar, setAutorizar] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const pedido = useRef(0);

  useEffect(() => {
    apiJson(`${API}/lojas`)
      .then((j) => setLojas(j.data || []))
      .catch((e) => {
        setLojas([]);
        setErro(e.message);
      });
  }, []);
  const codigosDasLojas = useMemo(() => (lojas || []).map((l) => String(l.code)), [lojas]);

  const montarQuery = (c, extra = {}) => {
    const p = new URLSearchParams();
    if (c.empresas.length) p.set('empresas', c.empresas.join(','));
    if (c.de) p.set('de', c.de);
    if (c.ate) p.set('ate', c.ate);
    if (c.situacao) p.set('situacao', c.situacao);
    if (c.modelo) p.set('modelo', c.modelo);
    if (c.movimento) p.set('movimento', c.movimento);
    if (c.recebimento) p.set('recebimento', c.recebimento);
    if (c.busca) p.set('busca', c.busca);
    for (const [k, v] of Object.entries(extra)) if (v != null && v !== '') p.set(k, v);
    return p.toString();
  };

  const carregar = useCallback(async (c, pg = 1) => {
    const meu = ++pedido.current;
    setCarregando(true);
    setErro('');
    try {
      const j = await apiJson(`${API}/notas?${montarQuery(c, { pagina: pg })}`);
      if (meu !== pedido.current) return;
      setD(j.data);
      setConsulta(c);
    } catch (e) {
      if (meu === pedido.current) setErro(e.message);
    } finally {
      if (meu === pedido.current) setCarregando(false);
    }
  }, []);

  // só carrega quando clica em BUSCAR
  const buscar = (e, sobre = {}) => {
    e?.preventDefault?.();
    setAviso(null);
    // o filtro padrão lista todas as empresas do grupo; aqui só valem as que emitem nota pelo HeadCoach
    const empresas = empresasSelecionadas.map((x) => Number(x.cd_empresa)).filter((c) => codigosDasLojas.includes(String(c)));
    if (!empresas.length) {
      setErro('Selecione ao menos uma empresa que emite nota pelo HeadCoach.');
      return;
    }
    // todas marcadas = todas as lojas (o servidor entende a lista vazia assim)
    const todas = empresas.length === codigosDasLojas.length;
    carregar({ empresas: todas ? [] : empresas, de, ate, situacao, modelo, movimento, recebimento, busca: busca.trim(), ...sobre }, 1);
  };

  // quantas notas com XML o .zip leva no filtro da busca (as com erro não têm XML válido)
  const noZip = useMemo(() => {
    if (!d || !consulta) return 0;
    // o servidor diz quantas notas do filtro têm XML (entrada de nota emitida fora do HeadCoach não tem)
    if (d.xmlNoFiltro != null) return d.xmlNoFiltro;
    if (consulta.situacao === 'autorizada') return d.resumo.autorizadas.qtd;
    if (consulta.situacao === 'cancelada') return d.resumo.canceladas.qtd;
    if (consulta.situacao === 'erro') return 0;
    return d.resumo.autorizadas.qtd + d.resumo.canceladas.qtd;
  }, [d, consulta]);

  const baixarZip = async () => {
    if (baixando || !noZip || !consulta) return;
    setBaixando(true);
    setAviso(null);
    try {
      const r = await baixarArquivo(`${API}/xml.zip?${montarQuery(consulta)}`, 'xml-notas-fiscais.zip', 900000);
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
  // entrada de transferência imprime a nota da loja de origem (é ela que foi lançada na entrada)
  const imprimir = (n) => imprimirDanfe(n.xmlNotaId ?? n.id, { cancelada: !n.deTerceiros && n.situacao === 'cancelada' }).catch((e) => setAviso({ ok: false, texto: e.message }));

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
      setVersaoDetalhe((v) => v + 1);
      if (consulta) carregar(consulta, d?.pagina || 1);
    }
  };

  const r = d?.resumo;
  const foraDoPeriodo = d ? d.paraAutorizarNoTotal - r.erro.paraAutorizar : 0;
  const th = 'px-2 py-1.5 text-left font-semibold';
  const td = 'px-2 py-[3px]';

  return (
    <div className="w-full flex flex-col items-stretch justify-start py-3 px-2" style={{ minHeight: ALTURA_MINIMA }}>
      <PageTitle title="Registro Fiscal" subtitle="Notas fiscais emitidas pelo HeadCoach por loja: autorizadas, canceladas e com erro" icon={Scroll} iconColor="text-indigo-600" />

      {/* filtros (padrão do projeto) — os dados só carregam ao clicar em Buscar */}
      <form onSubmit={buscar} className="mb-3 flex flex-col bg-white p-3 rounded-lg shadow-md w-full border border-[#000638]/10" data-filtros>
        <div className="mb-2">
          <span className="text-lg font-bold text-[#000638] flex items-center gap-1">
            <Funnel size={18} weight="bold" />
            Filtros
          </span>
          <span className="text-xs text-gray-500 mt-1">Selecione as empresas, o período e a situação das notas</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(180px,1.3fr)_122px_122px_122px_122px_178px_118px_minmax(150px,1fr)_auto] gap-2">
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
              <option value="">Todas</option>
              <option value="autorizada">Autorizadas</option>
              <option value="cancelada">Canceladas</option>
              <option value="erro">Com erro</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Movimento</label>
            <select data-movimento className={inputCls} value={movimento} onChange={(e) => setMovimento(e.target.value)}>
              <option value="">Entrada e saída</option>
              <option value="saida">Saída</option>
              <option value="entrada">Entrada</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Recebimento da transferência</label>
            <select data-recebimento className={inputCls} value={recebimento} onChange={(e) => setRecebimento(e.target.value)} title="Notas de transferência: a loja de destino já deu entrada no Recebimento de Transferência?">
              <option value="">Todas as notas</option>
              <option value="pendente">Pendente de recebimento</option>
              <option value="recebida">Já recebida</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Tipo</label>
            <select data-modelo className={inputCls} value={modelo} onChange={(e) => setModelo(e.target.value)}>
              <option value="">NF-e e NFC-e</option>
              <option value="55">NF-e</option>
              <option value="65">NFC-e</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Número, chave, cliente ou transação</label>
            <input data-busca className={inputCls} value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="ex.: 107, nome ou CPF" />
          </div>
          <div className="flex items-end">
            <button type="submit" data-buscar disabled={carregando || !lojas} className="flex items-center gap-1 bg-[#000638] text-white px-3 py-1 rounded-lg hover:bg-[#fe0000] disabled:opacity-50 disabled:cursor-not-allowed transition-colors h-7 text-xs font-bold shadow-md tracking-wide uppercase">
              {carregando ? <Spinner size={12} className="animate-spin" /> : <MagnifyingGlass size={12} weight="bold" />}
              <span>Buscar</span>
            </button>
          </div>
        </div>
      </form>

      {aviso && (
        <div data-aviso className={`mb-2 flex items-start justify-between gap-3 rounded-lg px-3 py-2 text-xs ring-1 ${aviso.ok ? 'bg-emerald-50 text-emerald-900 ring-emerald-200' : 'bg-rose-50 text-rose-900 ring-rose-200'}`}>
          <span>{aviso.texto}</span>
          <button type="button" className="rounded p-0.5 opacity-60 hover:opacity-100" onClick={() => setAviso(null)}>
            <X size={13} />
          </button>
        </div>
      )}
      {erro && <div className="mb-2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-900 ring-1 ring-rose-200" data-erro>{erro}</div>}
      {foraDoPeriodo > 0 && (
        <div data-fora-do-periodo className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 px-3 py-1.5 text-xs text-amber-900 ring-1 ring-amber-200">
          <span>
            <b>{foraDoPeriodo} nota(s) esperando autorização</b> fora deste período.
          </span>
          <button
            type="button"
            className={`${btnMini} bg-amber-600 px-2 text-white hover:bg-amber-700`}
            onClick={() => {
              setDe('');
              setAte('');
              setSituacao('erro');
              buscar(null, { de: '', ate: '', situacao: 'erro' });
            }}
          >
            Ver todas as notas com erro
          </button>
        </div>
      )}

      {!d && !carregando && !erro && (
        <div className="rounded-lg border border-dashed border-gray-300 bg-white px-3 py-10 text-center text-xs text-gray-500" data-vazio>
          Escolha os filtros e clique em <b>Buscar</b> para carregar as notas.
        </div>
      )}

      {d && (
        <div className="overflow-hidden rounded-lg border border-[#000638]/10 bg-white shadow-md" data-resultado>
          {/* topo da tabela: totais, baixar XML e páginas */}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-b border-gray-200 px-2.5 py-1.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-gray-600" data-total>
              <span>
                <b className="text-[#000638]">{d.total}</b> nota(s) · <b className="text-[#000638]">{fmtBRL(d.valorTotal)}</b>
              </span>
              <span className="text-gray-300">|</span>
              <span data-resumo="saida">
                <b className="text-sky-700">{r.saidas.qtd}</b> saídas ({fmtBRL(r.saidas.valor)})
              </span>
              <span data-resumo="entrada">
                <b className="text-purple-700">{r.entradas.qtd}</b> entradas ({fmtBRL(r.entradas.valor)})
              </span>
              <span className="text-gray-300">|</span>
              <span data-resumo="autorizada">
                <b className="text-emerald-700">{r.autorizadas.qtd}</b> autorizadas ({fmtBRL(r.autorizadas.valor)})
              </span>
              <span data-resumo="cancelada">
                <b className="text-gray-600">{r.canceladas.qtd}</b> canceladas ({fmtBRL(r.canceladas.valor)})
              </span>
              <span data-resumo="erro">
                <b className={r.erro.qtd ? 'text-rose-700' : 'text-gray-600'}>{r.erro.qtd}</b> com erro{r.erro.paraAutorizar ? ` (${r.erro.paraAutorizar} para autorizar)` : ''}
              </span>
              {r.pendentesRecebimento?.qtd > 0 && (
                <span data-resumo="pendente-recebimento" className="rounded-full bg-amber-100 px-2 py-px font-semibold text-amber-900 ring-1 ring-amber-300">
                  {r.pendentesRecebimento.qtd} pendente(s) de recebimento ({fmtBRL(r.pendentesRecebimento.valor)})
                </span>
              )}
              <span className="text-gray-400">
                {consulta?.de || consulta?.ate ? `${consulta.de ? fmtDia(consulta.de) : 'início'} a ${consulta.ate ? fmtDia(consulta.ate) : 'hoje'}` : 'todo o histórico'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {carregando && <Spinner size={13} className="animate-spin text-indigo-600" />}
              <button type="button" data-baixar-zip onClick={baixarZip} disabled={baixando || !noZip} className={`${btnMini} bg-[#000638] px-2 text-white hover:bg-[#fe0000]`} title="Baixa num arquivo .zip os XML das notas autorizadas e canceladas desta busca, com uma pasta por loja">
                {baixando ? <Spinner size={11} className="animate-spin" /> : <FileArchive size={12} weight="bold" />} {baixando ? 'Montando…' : `Baixar XML (${noZip})`}
              </button>
              {d.paginas > 1 && (
                <div className="flex items-center gap-0.5 text-[11px] text-gray-600">
                  <button type="button" className="rounded p-0.5 hover:bg-gray-100 disabled:opacity-30" disabled={d.pagina <= 1 || carregando} onClick={() => carregar(consulta, d.pagina - 1)}>
                    <CaretLeft size={13} />
                  </button>
                  {d.pagina} / {d.paginas}
                  <button type="button" className="rounded p-0.5 hover:bg-gray-100 disabled:opacity-30" disabled={d.pagina >= d.paginas || carregando} onClick={() => carregar(consulta, d.pagina + 1)}>
                    <CaretRight size={13} />
                  </button>
                </div>
              )}
            </div>
          </div>
          {/* uma linha por nota, tudo na mesma linha; se não couber, a tabela rola para o lado */}
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-[11px] leading-tight" data-tabela>
              <thead className="bg-[#000638] text-[10px] uppercase tracking-wide text-white">
                <tr>
                  <th className={th}>Emp.</th>
                  <th className={th}>Loja</th>
                  <th className={th}>Mov.</th>
                  <th className={th}>Tipo</th>
                  <th className={`${th} text-right`}>Número</th>
                  <th className={th}>Série</th>
                  <th className={th}>Emissão</th>
                  <th className={th}>Situação</th>
                  <th className={th}>Recebimento</th>
                  <th className={th}>Cliente / emitente</th>
                  <th className={th}>CPF / CNPJ</th>
                  <th className={`${th} text-right`}>Valor</th>
                  <th className={th}>Origem</th>
                  <th className={`${th} text-right`}>Transação</th>
                  <th className={th}>Observação</th>
                  <th className={th}>Chave de acesso</th>
                  <th className={`${th} sticky right-0 bg-[#000638] text-right`}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {d.notas.map((n) => {
                  const S = SITUACOES[n.situacao];
                  const obs = n.situacao === 'erro' ? [n.motivo, n.porQueNao].filter(Boolean).join(' — ') : n.situacao === 'cancelada' ? `cancelada em ${fmtDataHora(n.canceladaEm)}${n.cancelJustificativa ? ` · ${n.cancelJustificativa}` : ''}` : '';
                  const fundo = n.podeAutorizar ? 'bg-rose-50' : 'bg-white';
                  return (
                    <tr key={n.id} data-nota={n.id} data-situacao={n.situacao} onClick={() => setAberta(n.id)} title="Abrir os detalhes da nota" className={`group cursor-pointer hover:bg-indigo-50 ${n.podeAutorizar ? 'bg-rose-50/60' : ''} ${n.situacao === 'cancelada' ? 'text-gray-400' : 'text-gray-800'}`}>
                      <td className={`${td} font-bold tabular-nums text-[#000638]`}>{n.empresa}</td>
                      <td className={`${td} max-w-[150px] truncate`}>{n.empresaNome}</td>
                      <td className={td} data-movimento-nota={n.movimento}>
                        <Chip cls={MOVIMENTOS[n.movimento].cls}>{MOVIMENTOS[n.movimento].label}</Chip>
                      </td>
                      <td className={td}>{n.tipo}</td>
                      <td className={`${td} text-right font-bold tabular-nums`}>{n.numero}</td>
                      <td className={`${td} tabular-nums`}>{n.serie}</td>
                      <td className={`${td} tabular-nums`}>{fmtDataHora(n.emissao)}</td>
                      <td className={td}>
                        <Chip cls={S.cls}>{S.uma}</Chip>
                      </td>
                      <td className={td} data-recebimento-nota={n.remessa?.situacao || undefined}>
                        {n.remessa?.situacao === 'pendente' ? (
                          <span title={`A loja de destino${n.remessa.destino ? ` (${n.remessa.destino})` : ''} ainda não deu entrada no Recebimento de Transferência`}>
                            <Chip cls="bg-amber-100 text-amber-900 ring-amber-300">PENDENTE DE RECEBIMENTO</Chip>
                            {n.remessa.destino && (
                              <span className="ml-1 text-[10.5px] font-semibold text-amber-900">
                                {n.remessa.destino}
                                {n.remessa.destinoNome ? ` · ${n.remessa.destinoNome}` : ''}
                              </span>
                            )}
                            {n.remessa.dias != null && <span className={`ml-1 text-[10px] ${n.remessa.dias >= 3 ? 'font-bold text-rose-700' : 'text-gray-500'}`}>{n.remessa.dias === 0 ? 'hoje' : `há ${n.remessa.dias} d`}</span>}
                          </span>
                        ) : n.remessa?.situacao === 'recebida' ? (
                          <span className="text-[10.5px] text-emerald-700" title={`Recebida por ${n.remessa.recebidaPor || '—'}`}>
                            recebida{n.remessa.destino ? ` na ${n.remessa.destino}` : ''} em {fmtDataHora(n.remessa.recebidaEm)}
                            {n.remessa.divergencia ? ' · com divergência' : ''}
                          </span>
                        ) : (
                          <span className="text-gray-300">—</span>
                        )}
                      </td>
                      <td className={`${td} max-w-[190px] truncate`} title={n.cliente.nome || ''}>
                        {n.cliente.nome || <span className="text-gray-400">Consumidor não identificado</span>}
                      </td>
                      <td className={`${td} tabular-nums`}>{fmtDocumento(n.cliente.documento)}</td>
                      <td className={`${td} text-right font-semibold tabular-nums ${n.situacao === 'cancelada' ? 'line-through' : ''}`}>{fmtBRL(n.valor)}</td>
                      <td className={td}>{n.origemNome}</td>
                      <td className={`${td} text-right tabular-nums`}>{n.transacaoRotulo ?? n.vendaId}</td>
                      <td className={`${td} max-w-[260px] truncate ${n.situacao === 'erro' ? 'text-rose-700' : 'text-gray-500'}`} title={obs} data-motivo={n.situacao === 'erro' ? '' : undefined}>
                        {obs}
                      </td>
                      <td className={`${td} font-mono text-[10px] text-gray-500`}>{n.chave || '—'}</td>
                      <td className={`${td} sticky right-0 ${fundo} group-hover:bg-indigo-50`} onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-1">
                          {n.podeAutorizar && (
                            <button type="button" data-autorizar className={`${btnMini} bg-[#000638] text-white hover:bg-[#fe0000]`} onClick={() => setAutorizar(n)} title="Envia de novo à SEFAZ a nota desta transação, com o mesmo número">
                              <ArrowsClockwise size={11} weight="bold" /> Autorizar
                            </button>
                          )}
                          {n.temXml && (
                            <>
                              <button type="button" data-xml className={`${btnMini} bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200 hover:bg-indigo-100`} onClick={() => baixarXml(n)} disabled={baixandoXml === n.id} title="Baixar o XML desta nota">
                                {baixandoXml === n.id ? <Spinner size={11} className="animate-spin" /> : <DownloadSimple size={11} weight="bold" />} XML
                              </button>
                              <button type="button" className={`${btnMini} bg-gray-100 text-gray-700 hover:bg-gray-200`} onClick={() => imprimir(n)} title="Imprimir a nota">
                                <Printer size={11} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!d.notas.length && (
                  <tr>
                    <td colSpan={17} className="px-3 py-8 text-center text-xs text-gray-400">
                      Nenhuma nota neste filtro.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {d && (
        <p className="mt-1.5 flex items-center gap-1 text-[10.5px] text-gray-400">
          <CheckCircle size={11} /> Só as notas de produção aparecem aqui. O .zip leva as autorizadas e as canceladas; nota com erro não tem XML válido. Clique na nota para ver os detalhes.
        </p>
      )}

      {aberta && <DetalheNota id={aberta} versao={versaoDetalhe} onFechar={() => setAberta(null)} onAutorizar={(n) => setAutorizar(n)} onXml={baixarXml} onImprimir={imprimir} />}
      {autorizar && <AutorizarModal nota={autorizar} enviando={enviando} onConfirmar={confirmarAutorizar} onFechar={() => !enviando && setAutorizar(null)} />}
    </div>
  );
}
