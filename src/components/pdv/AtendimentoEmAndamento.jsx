// ============================================================================
// PDV CROSBY › ATENDIMENTO EM ANDAMENTO (Yago, 27/11/2026)
// Em 27/11/2026 a loja Ayrton Senna perdeu uma venda no meio do pagamento: o
// carrinho vivia só na tela e, quando a tela reiniciou, sumiram as peças e o
// cliente (que já tinha pago o Pix). Aqui o PDV passa a GUARDAR o atendimento
// enquanto ele é montado:
//   • no próprio aparelho (na hora, a cada mudança) — se a tela recarregar, o app
//     fechar ou a aba for reaberta, a venda volta sozinha, igual estava;
//   • no servidor (/api/pdv-atendimentos) — a loja vê as vendas em andamento,
//     retoma em outro aparelho e fica o LOG do que aconteceu com cada uma.
// O atendimento só sai de "em andamento" quando vira venda (finalizado) ou
// quando alguém o descarta, com o motivo.
//
// useAtendimentoEmAndamento  → a memória do carrinho (usado pelo PDVCrosby)
// AtendimentosModal          → a lista "Em andamento" + o log (conferência)
// ============================================================================
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ClockCounterClockwise, X, Spinner, ArrowCounterClockwise, Trash, Warning, CaretDown, CaretRight } from '@phosphor-icons/react';
import { apiJson, accessToken } from '../../utils/apiAuth';
import { API_BASE_URL } from '../../config/constants';

const API = '/api/pdv-atendimentos';
const CHAVE_LOCAL = 'pdv_crosby_atendimento';
const CHAVE_APARELHO = 'pdv_crosby_aparelho';
const ESPERA_SERVIDOR_MS = 1500;
const CANAL_ABAS = 'pdv_crosby_atendimento';
// tempo para outra aba do mesmo navegador dizer "essa venda está aberta aqui"
const ESPERA_OUTRA_ABA_MS = 350;

const novoId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
      });

// A memória do navegador guarda as vendas em andamento por id: { [id]: { id, empresa, salvoEm, etapa, estado } }.
// Quase sempre é uma só; são várias quando o PDV está aberto em mais de uma aba do mesmo navegador.
const valida = (j) => !!(j && j.id && j.estado && Array.isArray(j.estado.items) && j.estado.items.length > 0);
const lerTodas = () => {
  try {
    const j = JSON.parse(localStorage.getItem(CHAVE_LOCAL) || 'null');
    if (!j || typeof j !== 'object') return {};
    return Object.fromEntries(Object.entries(j).filter(([id, v]) => valida(v) && v.id === id));
  } catch {
    return {};
  }
};
// da mais recente para a mais antiga
const lerGuardadas = () => Object.values(lerTodas()).sort((a, b) => String(b.salvoEm || '').localeCompare(String(a.salvoEm || '')));
const escrever = (todas) => {
  try {
    if (Object.keys(todas).length) localStorage.setItem(CHAVE_LOCAL, JSON.stringify(todas));
    else localStorage.removeItem(CHAVE_LOCAL);
  } catch {
    /* armazenamento cheio ou bloqueado: o servidor continua guardando */
  }
};
const gravarLocal = (v) => escrever({ ...lerTodas(), [v.id]: v });
const apagarLocal = (id) => {
  if (!id) return;
  const todas = lerTodas();
  if (!(id in todas)) return;
  delete todas[id];
  escrever(todas);
};

/** Identidade deste aparelho (para saber onde o atendimento está aberto). */
export function aparelhoDoPdv() {
  let id = null;
  try {
    id = localStorage.getItem(CHAVE_APARELHO);
    if (!id) {
      id = novoId();
      localStorage.setItem(CHAVE_APARELHO, id);
    }
  } catch {
    id = 'sem-armazenamento';
  }
  const nome = `${typeof window !== 'undefined' && window.pdv ? 'App do PDV' : 'Navegador'} ${String(id).slice(0, 4)}`;
  return { id, nome };
}

/**
 * A memória do atendimento.
 *   ativo ........ usuário e empresa prontos (antes disso nada é lido nem gravado)
 *   empresa ...... empresa escolhida no PDV
 *   estado ....... tudo que a tela precisa para reabrir igual, ou null com o carrinho vazio
 *   resumo ....... { tipoVenda, vendedor: {code,nome}, cliente: {code,nome,cpfCnpj}|null, qtdPecas, total }
 *   etapa ........ 'montando' | 'pagamento'
 *   aplicar ...... (estado) => recoloca o atendimento na tela
 *   limparTela ... () => zera a tela (atendimento encerrado em outro lugar)
 *   pausado ...... true enquanto a venda está sendo gravada (não regrava o carrinho no meio)
 */
export function useAtendimentoEmAndamento({ ativo, empresa, estado, resumo, etapa, aplicar, limparTela, showToast, pausado = false }) {
  const aparelho = useMemo(aparelhoDoPdv, []);
  const atual = useRef({ id: null, encerrado: false, assinaturaFinal: null, noServidor: false });
  const fila = useRef(Promise.resolve());
  const espera = useRef(null);
  const ultimo = useRef(null); // último pacote montado (para gravar na hora ao fechar a tela)
  const tokenRef = useRef(null);
  const etapaEnviada = useRef(null); // última etapa que chegou ao servidor
  const [restaurado, setRestaurado] = useState(false); // a leitura do aparelho já aconteceu
  const [abertos, setAbertos] = useState([]); // atendimentos em andamento da loja (inclui o desta tela)
  const refs = useRef({});
  refs.current = { aplicar, limparTela, showToast, empresa };

  // uma chamada de cada vez, na ordem (gravar → encerrar nunca se cruzam)
  const naFila = useCallback((fn) => {
    const p = fila.current.then(fn, fn);
    fila.current = p.catch(() => {});
    return p;
  }, []);

  const recarregarAbertos = useCallback(async () => {
    if (!refs.current.empresa) return [];
    try {
      const j = await apiJson(`${API}?empresa=${refs.current.empresa}`);
      const lista = j?.data?.atendimentos || [];
      setAbertos(lista);
      return lista;
    } catch {
      return [];
    }
  }, []);

  // o atendimento foi encerrado ou assumido em outro lugar: esta tela larga dele
  const largar = useCallback((mensagem) => {
    const idAntes = atual.current.id;
    atual.current = { id: null, encerrado: false, assinaturaFinal: null, noServidor: false };
    ultimo.current = null;
    apagarLocal(idAntes);
    refs.current.limparTela?.();
    if (mensagem) refs.current.showToast?.('erro', mensagem);
  }, []);

  const mandar = useCallback(
    (pacote) =>
      naFila(async () => {
        if (!atual.current.id || atual.current.id !== pacote.id || atual.current.encerrado) return;
        try {
          await apiJson(`${API}/${pacote.id}`, { method: 'PUT', body: pacote.corpo, timeoutMs: 20000 });
          atual.current.noServidor = true;
        } catch (e) {
          const codigo = e.body?.error || e.body?.code;
          if (e.status === 409 && codigo === 'ENCERRADO') largar(e.body?.details?.status === 'finalizado' ? `Esta venda já foi finalizada em outro aparelho (venda ${e.body.details.vendaId || ''}).` : 'Este atendimento foi descartado em outro aparelho.');
          else if (e.status === 409 && codigo === 'EM_OUTRO_APARELHO') largar(`${e.message}. Esta tela foi limpa para a venda não ser feita duas vezes.`);
          // sem internet ou servidor fora: o aparelho continua guardando; tenta de novo na próxima mudança
        }
      }),
    [naFila, largar],
  );

  // ─── duas abas do PDV no mesmo navegador dividem a mesma memória: elas conversam para a venda
  // não ser aberta (e vendida) nas duas ───
  const canal = useRef(null);
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return undefined;
    const c = new BroadcastChannel(CANAL_ABAS);
    canal.current = c;
    c.onmessage = (ev) => {
      const m = ev.data || {};
      // outra aba quer saber se esta venda está aberta aqui
      if (m.tipo === 'quem-tem' && m.id && m.id === atual.current.id && !atual.current.encerrado) c.postMessage({ tipo: 'esta-aqui', id: m.id });
    };
    // a venda desta aba foi finalizada ou descartada em outra aba: esta larga dela
    const aoMudarMemoria = (ev) => {
      if (ev.key !== CHAVE_LOCAL) return;
      const ler = (v) => {
        try {
          return JSON.parse(v || 'null') || {};
        } catch {
          return {};
        }
      };
      const meu = atual.current.id;
      if (meu && !atual.current.encerrado && meu in ler(ev.oldValue) && !(meu in ler(ev.newValue))) largar('Esta venda foi finalizada ou descartada em outra aba do PDV. Esta tela foi limpa para ela não ser feita duas vezes.');
    };
    window.addEventListener('storage', aoMudarMemoria);
    return () => {
      window.removeEventListener('storage', aoMudarMemoria);
      c.close();
      canal.current = null;
    };
  }, [largar]);
  const abertaEmOutraAba = useCallback(
    (id) =>
      new Promise((resolve) => {
        if (typeof BroadcastChannel === 'undefined') return resolve(false);
        const c = new BroadcastChannel(CANAL_ABAS);
        const fim = (v) => {
          c.close();
          resolve(v);
        };
        c.onmessage = (ev) => ev.data?.tipo === 'esta-aqui' && ev.data.id === id && fim(true);
        c.postMessage({ tipo: 'quem-tem', id });
        return setTimeout(() => fim(false), ESPERA_OUTRA_ABA_MS);
      }),
    [],
  );

  // ─── ao abrir o PDV: o atendimento que ficou neste aparelho volta para a tela ───
  useEffect(() => {
    if (!ativo || restaurado) return undefined;
    let vivo = true;
    (async () => {
      // a mais recente que não está aberta em outra aba deste navegador
      let guardado = null;
      let emOutraAba = 0;
      for (const g of lerGuardadas()) {
        if (await abertaEmOutraAba(g.id)) emOutraAba += 1;
        else {
          guardado = g;
          break;
        }
      }
      if (!guardado && emOutraAba && vivo) refs.current.showToast?.('erro', 'Há uma venda em andamento aberta em outra aba do PDV neste navegador. Continue por lá.');
      if (guardado && vivo) {
        atual.current = { id: guardado.id, encerrado: false, assinaturaFinal: null, noServidor: false };
        refs.current.aplicar?.(guardado.estado);
        refs.current.showToast?.('ok', 'Venda em andamento recuperada: confira as peças e o cliente e continue.');
        // avisa o servidor (log) e confere se ela não foi encerrada em outro lugar
        naFila(async () => {
          try {
            await apiJson(`${API}/${guardado.id}/retomar`, { method: 'POST', body: { aparelho: aparelho.id, aparelhoNome: aparelho.nome, motivo: 'tela reaberta neste aparelho' } });
            atual.current.noServidor = true;
          } catch (e) {
            const codigo = e.body?.error || e.body?.code;
            if (e.status === 409 && codigo === 'ENCERRADO') largar(e.body?.details?.status === 'finalizado' ? `A venda que estava em andamento já foi finalizada (venda ${e.body.details.vendaId || ''}).` : 'A venda que estava em andamento foi descartada.');
            // 404 = nunca chegou ao servidor: a próxima gravação cria
          }
        });
      }
      if (vivo) setRestaurado(true);
    })();
    return () => {
      vivo = false;
    };
  }, [ativo, restaurado, aparelho, naFila, largar, abertaEmOutraAba]);

  // ─── a cada mudança: grava no aparelho na hora e no servidor logo depois ───
  const assinatura = estado ? JSON.stringify(estado) : '';
  useEffect(() => {
    if (!ativo || !restaurado || pausado) return undefined;
    const a = atual.current;
    if (!estado) {
      // carrinho vazio: o atendimento que existia foi esvaziado na tela
      if (a.id && !a.encerrado) {
        const id = a.id;
        const estavaNoServidor = a.noServidor;
        clearTimeout(espera.current);
        atual.current = { id: null, encerrado: false, assinaturaFinal: null, noServidor: false };
        ultimo.current = null;
        apagarLocal(id);
        if (estavaNoServidor) naFila(() => apiJson(`${API}/${id}/encerrar`, { method: 'POST', body: { status: 'descartado', motivo: 'A lista foi esvaziada na tela do PDV', aparelho: aparelho.id } }).catch(() => {}));
      } else if (a.encerrado) {
        atual.current = { id: null, encerrado: false, assinaturaFinal: null, noServidor: false };
      }
      return undefined;
    }
    const itens = JSON.stringify(estado.items || []);
    if (a.encerrado) {
      if (itens === a.assinaturaFinal) return undefined; // a venda que acabou de ser feita ainda está na tela
      atual.current = { id: null, encerrado: false, assinaturaFinal: null, noServidor: false };
    }
    if (!atual.current.id) atual.current.id = novoId();
    const id = atual.current.id;
    const corpo = { empresa: Number(empresa), etapa, ...resumo, estado, aparelho: aparelho.id, aparelhoNome: aparelho.nome };
    gravarLocal({ id, empresa: Number(empresa), salvoEm: new Date().toISOString(), etapa, estado });
    ultimo.current = { id, corpo };
    clearTimeout(espera.current);
    // abrir o pagamento é o momento crítico: grava sem esperar
    const jaNoPagamento = etapa === 'pagamento' && etapaEnviada.current !== 'pagamento';
    espera.current = setTimeout(
      () => {
        const pacote = ultimo.current;
        if (!pacote) return;
        etapaEnviada.current = pacote.corpo.etapa;
        mandar(pacote);
      },
      jaNoPagamento ? 0 : ESPERA_SERVIDOR_MS,
    );
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assinatura, etapa, ativo, restaurado, pausado, empresa]);

  // ─── a tela está fechando / recarregando: garante a última gravação e anota no log ───
  useEffect(() => {
    accessToken().then((t) => (tokenRef.current = t));
    const renovar = setInterval(() => accessToken().then((t) => (tokenRef.current = t)), 5 * 60 * 1000);
    const aoSair = () => {
      const pacote = ultimo.current;
      const a = atual.current;
      if (!pacote || !a.id || a.encerrado || !tokenRef.current) return;
      const cabecalho = { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenRef.current}` };
      try {
        fetch(`${API_BASE_URL}${API}/${pacote.id}`, { method: 'PUT', headers: cabecalho, body: JSON.stringify(pacote.corpo), keepalive: true }).catch(() => {});
        fetch(`${API_BASE_URL}${API}/${pacote.id}/eventos`, { method: 'POST', headers: cabecalho, body: JSON.stringify({ tipo: 'tela_fechada', aparelho: aparelho.id, detalhe: { etapa: pacote.corpo.etapa, pecas: pacote.corpo.qtdPecas, total: pacote.corpo.total } }), keepalive: true }).catch(() => {});
      } catch {
        /* a cópia do aparelho já está gravada */
      }
    };
    window.addEventListener('pagehide', aoSair);
    return () => {
      clearInterval(renovar);
      window.removeEventListener('pagehide', aoSair);
      clearTimeout(espera.current);
    };
  }, [aparelho]);

  // quantas vendas em andamento a loja tem (para o botão do PDV)
  useEffect(() => {
    if (!ativo || !empresa) return undefined;
    recarregarAbertos();
    const t = setInterval(recarregarAbertos, 60000);
    return () => clearInterval(t);
  }, [ativo, empresa, recarregarAbertos]);

  /** A venda foi gravada: o atendimento vira "finalizado" e aponta para ela. */
  const finalizar = useCallback(
    (vendaId) => {
      const a = atual.current;
      if (!a.id || a.encerrado) return;
      const id = a.id;
      const pacote = ultimo.current;
      clearTimeout(espera.current);
      atual.current = { ...a, encerrado: true, assinaturaFinal: JSON.stringify(pacote?.corpo?.estado?.items || []) };
      apagarLocal(id);
      naFila(async () => {
        try {
          // a venda pode ter sido fechada antes da 1ª gravação chegar: o registro precisa existir para o log
          if (!a.noServidor && pacote) await apiJson(`${API}/${id}`, { method: 'PUT', body: pacote.corpo });
          await apiJson(`${API}/${id}/encerrar`, { method: 'POST', body: { status: 'finalizado', vendaId, aparelho: aparelho.id } });
        } catch {
          /* a venda já está gravada; o atendimento fica para ser conferido na lista */
        }
        recarregarAbertos();
      });
    },
    [naFila, aparelho, recarregarAbertos],
  );

  /** Evento solto para o log (troca registrada, pagamento recusado…). */
  const anotar = useCallback(
    (tipo, detalhe = null) => {
      const id = atual.current.id;
      if (!id || atual.current.encerrado) return;
      naFila(async () => {
        try {
          if (!atual.current.noServidor && ultimo.current) {
            await apiJson(`${API}/${id}`, { method: 'PUT', body: ultimo.current.corpo });
            atual.current.noServidor = true;
          }
          await apiJson(`${API}/${id}/eventos`, { method: 'POST', body: { tipo, detalhe, aparelho: aparelho.id } });
        } catch {
          /* o log não derruba a venda */
        }
      });
    },
    [naFila, aparelho],
  );

  /** Retoma nesta tela um atendimento que ficou em andamento (deste ou de outro aparelho). */
  const retomar = useCallback(
    async (id) => {
      const j = await apiJson(`${API}/${id}/retomar`, { method: 'POST', body: { aparelho: aparelho.id, aparelhoNome: aparelho.nome } });
      const est = j?.data?.estado;
      if (!est || !Array.isArray(est.items) || !est.items.length) throw new Error('Este atendimento não tem peças guardadas');
      clearTimeout(espera.current);
      atual.current = { id, encerrado: false, assinaturaFinal: null, noServidor: true };
      gravarLocal({ id, empresa: Number(j.data.atendimento.empresa), salvoEm: new Date().toISOString(), etapa: 'montando', estado: est });
      refs.current.aplicar?.(est);
      recarregarAbertos();
      return j.data.atendimento;
    },
    [aparelho, recarregarAbertos],
  );

  /** Descarta um atendimento em andamento (com o motivo). Se for o desta tela, limpa a tela. */
  const descartar = useCallback(
    async (id, motivo) => {
      await apiJson(`${API}/${id}/encerrar`, { method: 'POST', body: { status: 'descartado', motivo, aparelho: aparelho.id } });
      if (atual.current.id === id) {
        clearTimeout(espera.current);
        atual.current = { id: null, encerrado: false, assinaturaFinal: null, noServidor: false };
        ultimo.current = null;
        apagarLocal(id);
        refs.current.limparTela?.();
      }
      recarregarAbertos();
    },
    [aparelho, recarregarAbertos],
  );

  const outros = abertos.filter((a) => a.id !== atual.current.id);
  return { idAtual: atual.current.id, aparelho, abertos, outros, recarregarAbertos, finalizar, anotar, retomar, descartar };
}

// ─── a lista "Em andamento" e o log de cada atendimento ─────────────────────
const fmtBRL = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtHora = (d) => (d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
const fmtHoraSeg = (d) => (d ? new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—');
const FORMAS = { pix: 'Pix', dinheiro: 'Dinheiro', credito: 'Crédito', debito: 'Débito', credito_loja: 'Credev', bluecard: 'BlueCard', cashback: 'Cashback', adiantamento: 'Adiantamento' };
const pagamentosEmTexto = (ps) => (Array.isArray(ps) && ps.length ? ps.map((p) => `${FORMAS[p.forma] || p.forma} ${fmtBRL(p.valor)}`).join(' + ') : null);
const EVENTOS = {
  aberto: (d) => `Atendimento começou${d?.pecas ? ` · ${d.pecas} peça(s), ${fmtBRL(d.total)}` : ''}`,
  pecas: (d) => `Peças: ${d?.de ?? '?'} → ${d?.para ?? '?'} · total ${fmtBRL(d?.total)}`,
  cliente: (d) => `Cliente selecionado: ${d?.nome || d?.code || ''}`,
  cliente_removido: () => 'Cliente retirado da venda',
  pagamento_aberto: (d) => `ABRIU O PAGAMENTO · ${fmtBRL(d?.total)}${pagamentosEmTexto(d?.pagamentos) ? ` · ${pagamentosEmTexto(d.pagamentos)}` : ''}`,
  pagamento_fechado: () => 'Fechou o pagamento sem finalizar',
  tela_fechada: (d) => `A TELA DO PDV FOI FECHADA OU RECARREGADA${d?.etapa === 'pagamento' ? ' com o pagamento aberto' : ''}`,
  tela_reaberta: () => 'Tela reaberta',
  retomado: (d) => `Venda retomada${d?.motivo ? ` (${d.motivo})` : ''}${d?.deAparelho ? ` · estava em ${d.deAparelho}` : ''}`,
  troca_registrada: (d) => `Troca registrada${d?.vendaId ? ` (transação ${d.vendaId})` : ''}: falta fechar a venda`,
  pagamento_tentativa: () => 'Confirmou o pagamento',
  pagamento_recusado: (d) => `A venda não foi gravada: ${d?.motivo || 'erro'}`,
  finalizado: (d) => `VIROU A VENDA ${d?.vendaId || ''}`,
  descartado: (d) => `DESCARTADO: ${d?.motivo || ''}`,
  aviso: (d) => d?.texto || 'Aviso',
};
const SITUACAO = {
  aberto: { rotulo: 'Em andamento', cls: 'bg-amber-50 text-amber-800 ring-amber-200' },
  finalizado: { rotulo: 'Virou venda', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  descartado: { rotulo: 'Descartado', cls: 'bg-gray-100 text-gray-600 ring-gray-200' },
};

export function AtendimentosModal({ empresa, empresaNome, idAtual, carrinhoVazio, onRetomar, onDescartar, onClose, showToast }) {
  const [filtro, setFiltro] = useState('aberto'); // aberto | todos (hoje)
  const [lista, setLista] = useState(null);
  const [erro, setErro] = useState('');
  const [aberto, setAberto] = useState(null); // id com o log aberto
  const [detalhe, setDetalhe] = useState({}); // id → { itens, pagamentos, eventos }
  const [descartando, setDescartando] = useState(null); // { id, motivo }
  const [ocupado, setOcupado] = useState(null);

  const carregar = useCallback(async () => {
    setErro('');
    try {
      const j = await apiJson(`${API}?empresa=${empresa}&status=${filtro}`);
      setLista(j.data.atendimentos || []);
    } catch (e) {
      setLista([]);
      setErro(e.message || 'Não consegui ler os atendimentos');
    }
  }, [empresa, filtro]);
  useEffect(() => {
    setLista(null);
    carregar();
  }, [carregar]);

  const abrirLog = async (id) => {
    if (aberto === id) return setAberto(null);
    setAberto(id);
    try {
      const j = await apiJson(`${API}/${id}`);
      setDetalhe((d) => ({ ...d, [id]: j.data }));
    } catch (e) {
      setDetalhe((d) => ({ ...d, [id]: { erro: e.message } }));
    }
    return null;
  };
  const retomar = async (a) => {
    setOcupado(a.id);
    try {
      await onRetomar(a.id);
      showToast?.('ok', `Venda de ${fmtBRL(a.total)} retomada: confira e finalize.`);
      onClose();
    } catch (e) {
      showToast?.('erro', e.message || 'Não consegui retomar');
      carregar();
    } finally {
      setOcupado(null);
    }
  };
  const descartar = async () => {
    const { id, motivo } = descartando;
    setOcupado(id);
    try {
      await onDescartar(id, motivo.trim());
      setDescartando(null);
      await carregar();
    } catch (e) {
      showToast?.('erro', e.message || 'Não consegui descartar');
    } finally {
      setOcupado(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/50 p-3" onClick={onClose}>
      <div data-atendimentos className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-gray-200 px-4 py-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-[#000638]">
              <ClockCounterClockwise size={18} weight="bold" /> Vendas em andamento
            </h2>
            <p className="text-xs text-gray-500">
              Empresa {empresa}
              {empresaNome ? ` — ${empresaNome}` : ''}. O PDV guarda cada atendimento enquanto ele é montado: se a tela reiniciar, a venda continua aqui para ser retomada.
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600" title="Fechar">
            <X size={18} />
          </button>
        </div>
        <div className="flex items-center gap-1 border-b border-gray-100 px-4 py-2">
          {[
            ['aberto', 'Em andamento'],
            ['todos', 'Tudo de hoje (com as finalizadas e descartadas)'],
          ].map(([k, rot]) => (
            <button key={k} type="button" data-filtro={k} onClick={() => setFiltro(k)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${filtro === k ? 'bg-[#000638] text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
              {rot}
            </button>
          ))}
        </div>
        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          {erro && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{erro}</div>}
          {lista === null && (
            <p className="flex items-center gap-2 p-4 text-sm text-gray-500">
              <Spinner size={16} className="animate-spin" /> Carregando…
            </p>
          )}
          {lista?.length === 0 && !erro && <p className="p-4 text-sm text-gray-500">{filtro === 'aberto' ? 'Nenhuma venda em andamento nesta loja.' : 'Nenhum atendimento hoje.'}</p>}
          {(lista || []).map((a) => {
            const sit = SITUACAO[a.status] || SITUACAO.aberto;
            const desta = a.id === idAtual;
            const parada = a.status === 'aberto' && !desta && a.minutosParado >= 5;
            const d = detalhe[a.id];
            return (
              <div key={a.id} data-atendimento={a.id} data-status={a.status} className={`rounded-xl border p-3 ${parada && a.etapa === 'pagamento' ? 'border-rose-300 bg-rose-50/60' : 'border-gray-200 bg-white'}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#000638]">
                      {fmtBRL(a.total)} · {a.qtdPecas} peça{a.qtdPecas === 1 ? '' : 's'}
                      {a.clienteNome ? ` · ${a.clienteNome}` : ' · sem cliente'}
                    </p>
                    <p className="text-xs text-gray-600">
                      {a.vendedorNome || 'sem vendedor'} · começou {fmtHora(a.criadoEm)} · última atividade {fmtHora(a.atualizadoEm)}
                      {a.clienteDocumento ? ` · ${a.clienteDocumento}` : ''}
                    </p>
                    <p className="text-[11px] text-gray-500">
                      {a.usuario || '—'} · {a.aparelhoNome || 'aparelho não informado'}
                      {a.status === 'finalizado' && a.vendaId ? ` · venda ${a.vendaId}` : ''}
                      {a.status === 'descartado' ? ` · ${a.motivo || ''} (${a.encerradoPor || '—'})` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-semibold ring-1 ${sit.cls}`}>{sit.rotulo}</span>
                    {a.status === 'aberto' && a.etapa === 'pagamento' && <span className="inline-flex items-center rounded-full bg-rose-100 px-2 py-0.5 text-[10.5px] font-bold text-rose-700 ring-1 ring-rose-200">Parou no pagamento</span>}
                    {desta && <span className="inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 text-[10.5px] font-semibold text-indigo-700 ring-1 ring-indigo-200">Nesta tela</span>}
                  </div>
                </div>
                {parada && (
                  <p className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-rose-700">
                    <Warning size={13} weight="fill" /> Parada há {a.minutosParado} min{a.etapa === 'pagamento' ? ' com o pagamento aberto: confira se o cliente pagou antes de descartar.' : '.'}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button type="button" data-log onClick={() => abrirLog(a.id)} className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-50">
                    {aberto === a.id ? <CaretDown size={12} /> : <CaretRight size={12} />} Peças e log
                  </button>
                  {a.status === 'aberto' && !desta && (
                    <button
                      type="button"
                      data-retomar
                      disabled={!carrinhoVazio || ocupado === a.id}
                      onClick={() => retomar(a)}
                      title={carrinhoVazio ? 'Traz as peças, o cliente e o desconto para esta tela' : 'Termine ou limpe a venda que está na tela antes de retomar outra'}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#000638] px-2.5 py-1 text-xs font-bold text-white disabled:opacity-40"
                    >
                      {ocupado === a.id ? <Spinner size={12} className="animate-spin" /> : <ArrowCounterClockwise size={12} weight="bold" />} Retomar esta venda
                    </button>
                  )}
                  {a.status === 'aberto' && (
                    <button type="button" data-descartar onClick={() => setDescartando({ id: a.id, motivo: '' })} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50">
                      <Trash size={12} /> Descartar
                    </button>
                  )}
                  {a.status === 'aberto' && !desta && !carrinhoVazio && <span className="text-[11px] text-gray-500">Para retomar, termine ou limpe a venda que está na tela.</span>}
                </div>
                {descartando?.id === a.id && (
                  <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 p-2">
                    <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wide text-rose-700">Por que esta venda está sendo descartada?</label>
                    <input data-motivo autoFocus value={descartando.motivo} onChange={(e) => setDescartando({ ...descartando, motivo: e.target.value })} placeholder="Ex.: cliente desistiu · venda refeita na transação 123" className="mb-2 h-9 w-full rounded-lg border border-rose-200 bg-white px-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-300" />
                    <div className="flex gap-2">
                      <button type="button" data-confirmar-descarte disabled={descartando.motivo.trim().length < 5 || ocupado === a.id} onClick={descartar} className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40">
                        Descartar
                      </button>
                      <button type="button" onClick={() => setDescartando(null)} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-white">
                        Voltar
                      </button>
                    </div>
                  </div>
                )}
                {aberto === a.id && (
                  <div data-detalhe className="mt-2 rounded-lg border border-gray-100 bg-gray-50 p-2.5">
                    {!d && (
                      <p className="flex items-center gap-2 text-xs text-gray-500">
                        <Spinner size={13} className="animate-spin" /> Lendo o log…
                      </p>
                    )}
                    {d?.erro && <p className="text-xs text-rose-700">{d.erro}</p>}
                    {d && !d.erro && (
                      <>
                        <p className="mb-1 text-[10.5px] font-semibold uppercase tracking-wide text-gray-500">Peças</p>
                        <ul className="mb-2 space-y-0.5 text-xs text-gray-800">
                          {d.itens.map((i, n) => (
                            <li key={n}>
                              {i.troca && <b className="text-rose-600">TROCA · </b>}
                              {i.quantidade}× {i.nome || i.productCode} <span className="text-gray-500">({i.sku || i.productCode})</span> · {fmtBRL(i.valorUnit - i.descontoUnit)}
                            </li>
                          ))}
                          {d.itens.length === 0 && <li className="text-gray-400">Sem peças guardadas.</li>}
                        </ul>
                        {pagamentosEmTexto(d.pagamentos) && <p className="mb-2 text-xs text-gray-800">Pagamento que estava sendo preenchido: <b>{pagamentosEmTexto(d.pagamentos)}</b></p>}
                        <p className="mb-1 text-[10.5px] font-semibold uppercase tracking-wide text-gray-500">Log</p>
                        <ol className="space-y-0.5 text-xs text-gray-800">
                          {d.eventos.map((e) => (
                            <li key={e.id} data-evento={e.tipo} className={/tela_fechada|descartado/.test(e.tipo) ? 'font-semibold text-rose-700' : e.tipo === 'finalizado' ? 'font-semibold text-emerald-700' : ''}>
                              <span className="font-mono text-gray-500">{fmtHoraSeg(e.em)}</span> · {(EVENTOS[e.tipo] || (() => e.tipo))(e.detalhe)}
                              {e.por ? <span className="text-gray-500"> · {e.por}</span> : null}
                            </li>
                          ))}
                        </ol>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
