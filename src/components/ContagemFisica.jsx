// Contagem física item por item (Yago, 30/11/2026), para a transferência com nota sem leitor:
//   • o Excel traz só código, modelo, cor e tamanho (utils/contagemPlanilha.js)
//   • a quantidade começa vazia e é digitada em cada item; não há preenchimento em lote
//   • saldo, preço e total só aparecem depois da contagem, e nada é ajustado no estoque
//   • item vazio = não contado (fica fora) · 0 = não encontrado
// O rascunho fica neste navegador; o registro definitivo vai com a nota (pedido_info.contagem).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { FileXls, Plus, Spinner, Warning, CheckCircle, Trash, ClipboardText } from '@phosphor-icons/react';
import { API_BASE_URL } from '../config/constants';
import { itensDaPlanilha } from '../utils/contagemPlanilha';

const fmtBRL = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const lerRascunho = (chave) => {
  try {
    const l = JSON.parse(localStorage.getItem(chave) || '[]');
    return Array.isArray(l) ? l : [];
  } catch {
    return [];
  }
};
export const limparRascunho = (chave) => {
  try {
    localStorage.removeItem(chave);
  } catch {
    /* sem armazenamento */
  }
};

const textoQtd = (q) => (q == null ? '' : String(q));

const Linha = ({ item, revisao, bloqueado, onContar }) => {
  const [txt, setTxt] = useState(textoQtd(item.quantidade));
  useEffect(() => setTxt(textoQtd(item.quantidade)), [item.quantidade]);
  // grava a cada tecla: assim o botão de conferir nunca usa um número antigo
  const digitar = (valor) => {
    const t = valor.replace(/\D/g, '').slice(0, 4);
    setTxt(t);
    const q = t === '' ? null : Number(t);
    if (q !== item.quantidade) onContar(item.code, q);
  };
  const borda = item.quantidade == null ? 'border-l-transparent' : revisao?.aviso ? 'border-l-amber-400 bg-amber-50/40' : 'border-l-emerald-500';
  return (
    <li className={`border-l-4 px-3 py-2 ${borda}`}>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-gray-800">{item.modelo || `Produto ${item.code}`}</p>
          <p className="text-[11px] text-gray-500">
            <b className="font-mono text-gray-700">{item.code}</b>
            {item.cor ? ` · ${item.cor}` : ''}
            {item.tam ? ` · ${item.tam}` : ''}
          </p>
        </div>
        <input
          type="text"
          inputMode="numeric"
          value={txt}
          onChange={(e) => digitar(e.target.value)}
          disabled={bloqueado}
          placeholder="—"
          aria-label={`Quantidade contada do código ${item.code}`}
          className="mb-0 h-10 w-16 shrink-0 rounded-lg border border-gray-300 text-center text-base font-bold tabular-nums"
        />
        <button
          type="button"
          onClick={() => onContar(item.code, (item.quantidade || 0) + 1)}
          disabled={bloqueado}
          aria-label={`Somar uma peça do código ${item.code}`}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#000638] text-white disabled:opacity-40"
        >
          <Plus size={16} weight="bold" />
        </button>
      </div>
      {revisao && (
        <p className={`mt-1 text-[11px] ${revisao.aviso ? 'font-semibold text-amber-800' : 'text-gray-500'}`}>
          {fmtBRL(revisao.valorUnit)} cada · {fmtBRL(revisao.valorUnit * revisao.quantidade)}
          {revisao.aviso ? ` · ${revisao.aviso}` : ''}
        </p>
      )}
    </li>
  );
};

const ContagemFisica = ({ chave, origem, por, bloqueado, onRevisada }) => {
  const [itens, setItens] = useState(() => lerRascunho(chave));
  const [busca, setBusca] = useState('');
  const [soVazios, setSoVazios] = useState(false);
  const [revisao, setRevisao] = useState(null);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const versao = useRef(0);

  // qualquer mudança na contagem derruba a conferência anterior
  const mudar = (fn) => {
    versao.current += 1;
    setRevisao(null);
    onRevisada(null);
    setItens(fn);
  };
  useEffect(() => {
    if (bloqueado) return;
    try {
      localStorage.setItem(chave, JSON.stringify(itens));
    } catch {
      /* sem armazenamento: a contagem segue na tela */
    }
  }, [chave, itens, bloqueado]);

  const importar = async (e) => {
    const arq = e.target.files?.[0];
    e.target.value = '';
    if (!arq) return;
    setErro('');
    try {
      const wb = XLSX.read(await arq.arrayBuffer());
      const novos = itensDaPlanilha(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 }));
      mudar((ant) => {
        const ja = new Map(ant.map((i) => [i.code, i]));
        for (const n of novos) if (!ja.has(n.code)) ja.set(n.code, { ...n, quantidade: null, em: null, por: null, historico: [] });
        return [...ja.values()];
      });
    } catch (err) {
      setErro(err.message);
    }
  };

  const contar = (code, quantidade) => {
    const em = new Date().toISOString();
    mudar((ant) =>
      ant.map((i) => (i.code === code ? { ...i, quantidade, em, por, historico: [...(i.historico || []), { de: i.quantidade, para: quantidade, em, por }].slice(-200) } : i)),
    );
  };

  const contados = itens.filter((i) => i.quantidade != null);
  const pecas = contados.reduce((s, i) => s + i.quantidade, 0);
  const porCodigo = useMemo(() => new Map((revisao?.itens || []).map((i) => [i.productCode, i])), [revisao]);
  const b = busca.trim().toLowerCase();
  const visiveis = itens.filter((i) => (!soVazios || i.quantidade == null) && (!b || `${i.code} ${i.modelo} ${i.cor} ${i.tam}`.toLowerCase().includes(b)));

  const conferir = async () => {
    setBusy(true);
    setErro('');
    const v = versao.current;
    const contagem = { itens: contados.map((i) => ({ productCode: i.code, quantidade: i.quantidade, em: i.em, por: i.por, historico: i.historico })) };
    try {
      const r = await fetch(`${API_BASE_URL}/api/transferencias/nota/contagem`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ origem, contagem }),
      });
      const j = await r.json();
      if (!j.success) throw new Error(j.message || 'Não consegui conferir a contagem');
      if (v !== versao.current) return; // a contagem mudou enquanto consultava
      setRevisao(j.data);
      onRevisada({ contagem, itens: j.data.itens, semPreco: j.data.semPreco });
      if (j.data.semPreco?.length) setErro(`Sem preço de atacado no TOTVS: ${j.data.semPreco.join(', ')}`);
    } catch (err) {
      setErro(err.message);
    } finally {
      setBusy(false);
    }
  };

  const avisos = (revisao?.itens || []).filter((i) => i.aviso).length;
  return (
    <section className="rounded-xl border border-gray-200 bg-white shadow-sm" data-contagem>
      <div className="space-y-2 px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex flex-1 items-center gap-1.5 text-sm font-bold text-[#000638]">
            <ClipboardText size={15} /> Contagem física
          </span>
          <label className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-bold text-[#000638] ring-1 ring-gray-300 hover:bg-gray-50 ${bloqueado ? 'pointer-events-none opacity-40' : ''}`}>
            <FileXls size={15} /> Importar Excel
            <input type="file" accept=".xlsx,.xls" onChange={importar} disabled={bloqueado} className="hidden" />
          </label>
          {itens.length > 0 && (
            <button
              type="button"
              disabled={bloqueado}
              onClick={() => window.confirm('Apagar toda a contagem?') && mudar(() => [])}
              className="grid h-9 w-9 place-items-center rounded-lg text-rose-600 ring-1 ring-rose-200 disabled:opacity-40"
              title="Apagar a contagem"
            >
              <Trash size={14} />
            </button>
          )}
        </div>
        <p className="text-[11px] text-gray-500">
          Do Excel vêm só o código, o modelo, a cor e o tamanho. Conte as peças e digite a quantidade (ou toque no +). <b>Vazio</b> = não contado, fica fora da nota. <b>0</b> = não encontrado.
        </p>
        {itens.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar código, modelo, cor ou tamanho"
              className="mb-0 h-9 min-w-0 flex-1 rounded-lg border border-gray-300 px-2 text-sm"
            />
            <label className="inline-flex items-center gap-1 text-xs text-gray-600">
              <input type="checkbox" checked={soVazios} onChange={(e) => setSoVazios(e.target.checked)} className="mb-0" /> Só os não contados
            </label>
            <span className="text-xs text-gray-600">
              <b className="text-[#000638]">{contados.length}</b> de {itens.length} itens · <b className="text-[#000638]">{pecas}</b> pç
            </span>
          </div>
        )}
        {erro && <p className="rounded-lg bg-rose-50 px-2 py-1.5 text-xs text-rose-700 ring-1 ring-rose-200">{erro}</p>}
      </div>
      {itens.length === 0 ? (
        <p className="border-t border-gray-100 px-3 py-8 text-center text-xs text-gray-400">Importe o Excel para começar a contagem.</p>
      ) : (
        <>
          <ul className="max-h-[60vh] divide-y divide-gray-100 overflow-y-auto border-t border-gray-100">
            {visiveis.map((i) => (
              <Linha key={i.code} item={i} revisao={porCodigo.get(i.code)} bloqueado={bloqueado} onContar={contar} />
            ))}
          </ul>
          <div className="space-y-2 border-t border-gray-100 p-3">
            {revisao && (
              <p className={`flex items-center gap-1.5 rounded-lg p-2 text-xs ring-1 ${avisos ? 'bg-amber-50 text-amber-900 ring-amber-200' : 'bg-emerald-50 text-emerald-800 ring-emerald-200'}`}>
                {avisos ? <Warning size={15} weight="fill" /> : <CheckCircle size={15} weight="fill" />}
                {avisos ? `${avisos} item(ns) acima do saldo do TOTVS: reconte antes de emitir. O estoque não é ajustado.` : 'Nenhum item acima do saldo do TOTVS.'}
              </p>
            )}
            <button
              type="button"
              onClick={conferir}
              disabled={busy || bloqueado || pecas === 0}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#000638] text-sm font-bold text-white disabled:opacity-40"
            >
              {busy && <Spinner size={15} className="animate-spin" />} Conferir contagem e levar para a nota
            </button>
          </div>
        </>
      )}
    </section>
  );
};

export default ContagemFisica;
