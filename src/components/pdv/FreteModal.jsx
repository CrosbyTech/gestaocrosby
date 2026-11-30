// ============================================================================
// PDV CROSBY › FRETE (Yago, 30/11/2026)
// Botão "Frete" do PDV: o caixa escolhe a transportadora (BEE, UBER, CORREIOS) e
// digita o valor. O frete soma no total da venda, entra no pagamento e no
// faturamento, e vai para a nota fiscal como frete, com a transportadora.
// Venda com frete é entrega: precisa do cliente identificado, com endereço no
// mesmo estado da loja (a nota leva o endereço) — o servidor confere ao gravar.
// ============================================================================
import React, { useEffect, useRef, useState } from 'react';
import { Truck, X } from '@phosphor-icons/react';

export const TRANSPORTADORAS_FRETE = [
  { k: 'BEE', nome: 'Bee' },
  { k: 'UBER', nome: 'Uber' },
  { k: 'CORREIOS', nome: 'Correios' },
];
export const nomeDaTransportadora = (k) => TRANSPORTADORAS_FRETE.find((t) => t.k === k)?.nome || k || '';

const fmtBRL = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
// "15", "15,5", "1.234,56" → número com 2 casas (ou null)
const lerValor = (txt) => {
  const s = String(txt ?? '').trim().replace(/\s|R\$/g, '');
  if (!s) return null;
  const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
};

export default function FreteModal({ frete, temCliente, onSalvar, onTirar, onClose }) {
  const [transportadora, setTransportadora] = useState(frete?.transportadora || '');
  const [valor, setValor] = useState(frete?.valor ? String(frete.valor.toFixed(2)).replace('.', ',') : '');
  const inputRef = useRef(null);
  useEffect(() => {
    inputRef.current?.focus();
    const esc = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  const n = lerValor(valor);
  const pronto = !!transportadora && n != null && n > 0;
  const salvar = () => pronto && onSalvar({ transportadora, valor: n });

  return (
    <div className="fixed inset-0 z-[72] flex items-center justify-center bg-black/50 p-3" onClick={onClose}>
      <div data-frete-modal className="w-full max-w-sm rounded-2xl bg-white p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-[#000638]">
              <Truck size={18} weight="bold" /> Frete da venda
            </h2>
            <p className="text-xs text-gray-500">O frete soma no total, entra no pagamento e vai para a nota fiscal.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600" title="Fechar">
            <X size={16} />
          </button>
        </div>

        <p className="mb-1 mt-3 text-[10.5px] font-semibold uppercase tracking-wide text-gray-500">Transportadora</p>
        <div className="grid grid-cols-3 gap-2">
          {TRANSPORTADORAS_FRETE.map((t) => (
            <button
              key={t.k}
              type="button"
              data-transportadora={t.k}
              onClick={() => {
                setTransportadora(t.k);
                inputRef.current?.focus();
              }}
              className={`h-11 rounded-lg text-sm font-bold ring-1 ${transportadora === t.k ? 'bg-[#000638] text-white ring-[#000638]' : 'bg-white text-[#000638] ring-gray-300 hover:bg-gray-50'}`}
            >
              {t.nome.toUpperCase()}
            </button>
          ))}
        </div>

        <label className="mb-1 mt-3 block text-[10.5px] font-semibold uppercase tracking-wide text-gray-500">Valor do frete (R$)</label>
        <input
          ref={inputRef}
          data-frete-valor
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && salvar()}
          inputMode="decimal"
          placeholder="0,00"
          className="mb-0 h-11 w-full rounded-lg border border-gray-300 px-3 text-right text-lg font-bold tabular-nums text-[#000638] focus:outline-none focus:ring-2 focus:ring-[#000638]/30"
        />
        {valor.trim() !== '' && !(n > 0) && <p className="mt-1 text-xs text-rose-600">Digite um valor maior que zero.</p>}

        {!temCliente && (
          <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800 ring-1 ring-amber-200">
            Venda com frete é entrega: selecione o cliente (com endereço no cadastro) antes de finalizar. A nota sai com o endereço dele.
          </p>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2">
          {frete ? (
            <button type="button" data-frete-tirar onClick={onTirar} className="h-10 rounded-lg text-sm font-semibold text-rose-600 ring-1 ring-rose-200 hover:bg-rose-50">
              Tirar o frete
            </button>
          ) : (
            <button type="button" onClick={onClose} className="h-10 rounded-lg text-sm font-semibold text-gray-600 ring-1 ring-gray-300 hover:bg-gray-50">
              Cancelar
            </button>
          )}
          <button type="button" data-frete-salvar disabled={!pronto} onClick={salvar} className="h-10 rounded-lg bg-[#000638] text-sm font-bold text-white disabled:opacity-40">
            {pronto ? `Adicionar ${fmtBRL(n)}` : 'Adicionar'}
          </button>
        </div>
      </div>
    </div>
  );
}
