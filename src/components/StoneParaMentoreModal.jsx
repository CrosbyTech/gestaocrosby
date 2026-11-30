// ============================================================================
// TRANSFERIR PARA MÊNTORE — janela aberta pelo card de saldos da Liberação de
// Pagamento do HeadCoach. Yago, 30/11/2026.
//
// Escolhe UMA conta Stone de origem e digita quanto vai para cada conta Mêntore
// do grupo. Ao clicar em TRANSFERIR o pedido entra na fila do bot (a mesma do
// Entre contas): um Pix por conta Mêntore, o Fábio aprova no app da Stone e o
// HeadCoach marca como FEITA quando a saída aparece no extrato. Não gera
// duplicata — é entre contas do grupo.
//
// As contas Mêntore e as chaves ficam no cadastro do servidor
// (stone_contas_mentore); ninguém digita chave aqui.
// Rotas: GET /api/stone-bot/transferencias · POST /api/stone-bot/transferencias/mentore.
// ============================================================================
import React, { useCallback, useEffect, useState } from 'react';
import { Bank, Spinner, X, CheckCircle, Warning, Clock, ArrowsClockwise, PaperPlaneTilt } from '@phosphor-icons/react';
import { apiJson } from '../utils/apiAuth';

const API = '/api/stone-bot';
const fmtBRL = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const num = (v) => Number(String(v ?? '').replace(/\./g, '').replace(',', '.')) || 0;
const fmtQuando = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Recife', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
const fmtCnpj = (c) => String(c || '').replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
const inputCls = 'mb-0 h-9 w-full rounded-lg border border-gray-300 bg-white px-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#000638]/30';
const labelCls = 'mb-0.5 block text-[10px] font-bold uppercase tracking-wide text-gray-500';
const COR = {
  fila: 'bg-gray-100 text-gray-700 border-gray-300',
  processando: 'bg-blue-100 text-blue-800 border-blue-300',
  incluido: 'bg-amber-100 text-amber-800 border-amber-300',
  efetivada: 'bg-green-100 text-green-800 border-green-300',
  erro: 'bg-rose-100 text-rose-800 border-rose-300',
  bloqueado: 'bg-rose-100 text-rose-800 border-rose-300',
  verificar: 'bg-orange-100 text-orange-800 border-orange-300',
  cancelada: 'bg-gray-100 text-gray-500 border-gray-200',
};

export default function StoneParaMentoreModal({ onFechar }) {
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [origem, setOrigem] = useState('');
  const [valores, setValores] = useState({}); // id da conta Mêntore → texto digitado
  const [senha, setSenha] = useState('');

  const carregar = useCallback(async () => {
    try {
      const j = await apiJson(`${API}/transferencias`);
      setDados(j.data);
      setErro('');
    } catch (e) {
      setErro(e.message);
    }
  }, []);
  useEffect(() => {
    carregar();
    const t = setInterval(carregar, 20000); // acompanha a fila enquanto a janela está aberta
    return () => clearInterval(t);
  }, [carregar]);

  const contas = dados?.contas || [];
  const mentore = dados?.mentore || [];
  const contaOrigem = contas.find((c) => c.id === origem);
  const itens = mentore.map((m) => ({ destino: m.id, valor: num(valores[m.id]) })).filter((i) => i.valor > 0);
  const total = itens.reduce((s, i) => s + i.valor, 0);
  const passaDoSaldo = contaOrigem?.saldo != null && total > Number(contaOrigem.saldo) + 0.005;
  const podeTransferir = !!origem && itens.length > 0 && !!senha && !passaDoSaldo;
  const feitasParaMentore = (dados?.transferencias || []).filter((t) => t.paraMentore);

  const transferir = async () => {
    setOcupado(true);
    setAviso(null);
    try {
      const j = await apiJson(`${API}/transferencias/mentore`, { method: 'POST', body: { origem, itens, senha } });
      setAviso({ tipo: 'ok', msg: `${j.message || 'Transferências na fila'}. O bot inclui na Stone e avisa o Fábio no grupo para aprovar.` });
      setSenha('');
      setValores({});
      await carregar();
    } catch (e) {
      setAviso({ tipo: 'erro', msg: e.message });
    } finally {
      setOcupado(false);
    }
  };
  const cancelar = async (t) => {
    setOcupado(true);
    try {
      await apiJson(`${API}/transferencias/${t.id}/cancelar`, { method: 'POST' });
      await carregar();
    } catch (e) {
      setAviso({ tipo: 'erro', msg: e.message });
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/40 p-4" onClick={onFechar}>
      <div className="my-8 w-full max-w-3xl rounded-2xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center gap-2">
          <PaperPlaneTilt size={20} weight="bold" className="text-[#000638]" />
          <h3 className="flex-1 text-lg font-bold text-[#000638]">Transferir para Mêntore</h3>
          <button onClick={carregar} className="rounded-lg p-1 text-gray-500 hover:bg-gray-100" title="Atualizar">
            <ArrowsClockwise size={16} />
          </button>
          <button onClick={onFechar} className="rounded-lg p-1 text-gray-500 hover:bg-gray-100">
            <X size={18} />
          </button>
        </div>
        {erro && <p className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200">{erro}</p>}
        {aviso && <p className={`mb-3 rounded-xl px-3 py-2 text-sm ring-1 ${aviso.tipo === 'ok' ? 'bg-emerald-50 text-emerald-800 ring-emerald-200' : 'bg-rose-50 text-rose-700 ring-rose-200'}`}>{aviso.msg}</p>}
        {dados && dados.ativo === false && <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 ring-1 ring-amber-200">A transferência entre contas está desligada no servidor.</p>}

        {!dados ? (
          !erro && (
            <div className="py-10 text-center text-gray-400">
              <Spinner size={20} className="mx-auto animate-spin" />
            </div>
          )
        ) : (
          <div>
            <div className="mb-3">
              <label className={labelCls}>Conta Stone de origem</label>
              <select value={origem} onChange={(e) => setOrigem(e.target.value)} className={inputCls}>
                <option value="">Escolha a conta que vai pagar…</option>
                {contas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.final} · {c.titular} · {c.saldo != null ? fmtBRL(c.saldo) : 'saldo não lido'}
                  </option>
                ))}
              </select>
              {contaOrigem && (
                <p className="mt-1 text-[11px] text-gray-500">
                  Saldo da última consulta do bot: <b className="text-gray-800">{contaOrigem.saldo != null ? fmtBRL(contaOrigem.saldo) : '—'}</b>
                  {contaOrigem.saldoEm ? ` (${fmtQuando(contaOrigem.saldoEm)})` : ''}
                </p>
              )}
            </div>

            <p className={labelCls}>Quanto vai para cada Mêntore</p>
            {mentore.length === 0 ? (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-200">Nenhuma conta Mêntore cadastrada no servidor.</p>
            ) : (
              <div className="overflow-hidden rounded-lg ring-1 ring-gray-200">
                <table className="w-full text-left text-sm">
                  <tbody className="divide-y divide-gray-100">
                    {mentore.map((m) => (
                      <tr key={m.id}>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-1.5 font-bold text-gray-900">
                            <Bank size={14} className="text-gray-500" /> {m.apelido}
                          </div>
                          <div className="text-[11px] text-gray-500">
                            {m.titular} · {fmtCnpj(m.cnpj)} · chave {m.chave}
                          </div>
                        </td>
                        <td className="w-40 px-3 py-2">
                          <input
                            inputMode="decimal"
                            value={valores[m.id] || ''}
                            onChange={(e) => setValores((v) => ({ ...v, [m.id]: e.target.value }))}
                            placeholder="0,00"
                            className="h-9 w-full rounded-lg border border-gray-300 px-2 text-right text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#000638]/30"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-gray-200 bg-gray-50">
                      <td className="px-3 py-2 text-xs font-bold uppercase tracking-wide text-gray-600">
                        Total · {itens.length} transferência(s)
                      </td>
                      <td className={`px-3 py-2 text-right text-sm font-extrabold tabular-nums ${passaDoSaldo ? 'text-rose-700' : 'text-gray-900'}`}>{fmtBRL(total)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
            {passaDoSaldo && <p className="mt-1 text-[11px] font-semibold text-rose-700">O total passa do saldo da conta de origem ({fmtBRL(contaOrigem.saldo)}).</p>}

            <div className="mt-3">
              <label className={labelCls}>Sua senha do HeadCoach</label>
              <input type="password" autoComplete="off" value={senha} onChange={(e) => setSenha(e.target.value)} className={inputCls} />
            </div>
            <button
              type="button"
              disabled={ocupado || !podeTransferir || dados.ativo === false}
              onClick={transferir}
              className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#000638] text-sm font-bold text-white hover:bg-indigo-900 disabled:opacity-40"
            >
              {ocupado ? <Spinner size={16} className="animate-spin" /> : <PaperPlaneTilt size={16} weight="bold" />} TRANSFERIR PARA MÊNTORE
            </button>
            <p className="mt-1.5 text-[11px] text-gray-500">
              O bot inclui um Pix por conta Mêntore e só confirma se a Stone devolver o CNPJ esperado como recebedor. O dinheiro só sai quando o Fábio aprova no app. Não gera duplicata: fica como entre contas. Precisa do bot ligado e logado
              na Stone.
            </p>

            <p className="mb-1 mt-4 text-[11px] font-bold uppercase tracking-wide text-gray-500">Últimas transferências para Mêntore (15 dias)</p>
            <div className="max-h-52 overflow-auto rounded-lg ring-1 ring-gray-200">
              {feitasParaMentore.length === 0 ? (
                <div className="py-6 text-center text-xs text-gray-400">Nenhuma transferência para Mêntore pedida.</div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-gray-50 text-[10px] uppercase tracking-wide text-gray-500">
                    <tr>
                      <th className="px-2 py-1.5">Pedida em</th>
                      <th className="px-2 py-1.5">De → Para</th>
                      <th className="px-2 py-1.5 text-right">Valor</th>
                      <th className="px-2 py-1.5">Situação</th>
                      <th className="px-2 py-1.5" />
                    </tr>
                  </thead>
                  <tbody>
                    {feitasParaMentore.map((t) => (
                      <tr key={t.id} className="border-t border-gray-100 align-top">
                        <td className="whitespace-nowrap px-2 py-1.5 text-gray-600" title={t.solicitadoPor || ''}>
                          {fmtQuando(t.criadoEm)}
                        </td>
                        <td className="whitespace-nowrap px-2 py-1.5 font-bold">
                          {t.origem} → {t.destino}
                        </td>
                        <td className="whitespace-nowrap px-2 py-1.5 text-right tabular-nums">{t.valor != null ? fmtBRL(t.valor) : '—'}</td>
                        <td className="px-2 py-1.5">
                          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${COR[t.status] || ''}`}>
                            {t.status === 'efetivada' ? <CheckCircle size={11} weight="fill" /> : ['incluido', 'fila', 'processando'].includes(t.status) ? <Clock size={11} weight="bold" /> : <Warning size={11} weight="bold" />}
                            {t.situacao}
                          </span>
                          {t.erro && <div className="mt-0.5 text-[10px] text-rose-700">{t.erro}</div>}
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          {t.status === 'fila' && (
                            <button type="button" disabled={ocupado} onClick={() => cancelar(t)} className="text-[11px] font-semibold text-rose-700 underline disabled:opacity-40">
                              cancelar
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
