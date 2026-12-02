import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
} from 'react';
import { useLocation } from 'react-router-dom';
// (a URL guardada de cada aba — ver guardaUrl — é devolvida por destinoDaAba)
import { TABS_STORAGE_KEY } from '../../utils/appTabs';

// Páginas que abrem em aba, agrupadas pelas seções da Sidebar.
// label: texto da aba (único — duas seções podem ter "Consulta")
// group: seção de origem, exibida no tooltip
// dot: cor do marcador, alinhada à cor da seção na Sidebar
// guardaUrl: a página usa parâmetros na URL (?chave=…); a aba guarda os dela e
//   continua vendo esses parâmetros mesmo com outra página na frente
// naoDescartar: tem trabalho em andamento (venda, conferência) — não é a aba
//   escolhida para sair quando o limite de abas estoura
const HC = { group: 'HeadCoach', dot: 'bg-indigo-500' };
const TABBED_PAGES = {
  // ---- HeadCoach (todas as páginas do menu HEADCOACH) ----
  '/headcoach/caixa/abertura': { label: 'Caixa · Abertura', ...HC },
  '/headcoach/caixa/contagem': { label: 'Caixa · Contagem', ...HC },
  '/headcoach/caixa/fechamento': { label: 'Caixa · Fechamento', ...HC },
  '/headcoach/caixa/historico': { label: 'Caixa · Histórico', ...HC },
  '/headcoach/transacoes': { label: 'Transações', ...HC },
  '/headcoach/clientes': { label: 'Clientes', ...HC },
  '/headcoach/contas-receber': { label: 'Contas a Receber HC', ...HC },
  '/headcoach/contas-pagar': { label: 'Contas a Pagar HC', ...HC },
  '/headcoach/liberacao-pagamento': { label: 'Liberação de Pagamento HC', ...HC },
  '/headcoach/contas-fixas-lojas': { label: 'Contas Fixas das Lojas', ...HC },
  '/headcoach/saldos-clientes': { label: 'Saldo Cliente', ...HC },
  '/headcoach/cancelamento-transacao': { label: 'Cancelamento de Transação', ...HC },
  '/headcoach/liberacao-desconto': { label: 'Liberação de Desconto', ...HC },
  '/headcoach/registro-fiscal': { label: 'Registro Fiscal', ...HC },
  '/headcoach/limite-clientes': { label: 'Limite de Clientes', ...HC },
  '/expedicao/pedidos-venda': { label: 'Pedido de Venda', ...HC },
  '/expedicao/faturamento': { label: 'Faturamento', ...HC, guardaUrl: true, naoDescartar: true },
  '/transferencias-mercadoria': { label: 'Transferências', ...HC },
  '/expedicao/brejinho/pedidos': { label: 'Brejinho · Pedidos', ...HC },
  '/expedicao/brejinho/faturamento': { label: 'Brejinho · Faturamento', ...HC, guardaUrl: true, naoDescartar: true },
  '/tecnologia/pdv-crosby': { label: 'PDV Crosby', ...HC, naoDescartar: true },
  '/varejo/transferencia-lojas': { label: 'Transferência entre Lojas', ...HC, naoDescartar: true },
  '/varejo/recebimento-mercadoria': { label: 'Recebimento de Transferência', ...HC, naoDescartar: true },
  '/balanco-rfid/arquivos': { label: 'Balanço RFID', ...HC },
  '/headcoach/estoque': { label: 'Estoque', ...HC },
  '/headcoach/estoque-dryland': { label: 'Estoque Dryland', ...HC },
  '/headcoach/api': { label: 'API HeadCoach', ...HC },


  // ---- Financeiro › Contas a Pagar ----
  '/contas-a-pagar': {
    label: 'Consulta (Pagar)',
    group: 'Contas a Pagar',
    dot: 'bg-red-500',
  },
  '/dash-contas-a-pagar': {
    label: 'Dashboard (Pagar)',
    group: 'Contas a Pagar',
    dot: 'bg-red-500',
  },
  '/emprestimos': {
    label: 'Empréstimos',
    group: 'Contas a Pagar',
    dot: 'bg-red-500',
  },
  '/despesa-filial': {
    label: 'Controle de Filiais',
    group: 'Contas a Pagar',
    dot: 'bg-red-500',
  },
  '/despesas-fixas': {
    label: 'Despesas Fixas',
    group: 'Contas a Pagar',
    dot: 'bg-red-500',
  },
  '/despesas-industria': {
    label: 'Despesas de Indústria',
    group: 'Contas a Pagar',
    dot: 'bg-red-500',
  },
  '/renegociacoes': {
    label: 'Renegociações',
    group: 'Contas a Pagar',
    dot: 'bg-red-500',
  },
  '/cto': {
    label: 'CTO',
    group: 'Contas a Pagar',
    dot: 'bg-red-500',
  },
  '/liberacao-pagamento': {
    label: 'Liberação de Pagamento',
    group: 'Contas a Pagar',
    dot: 'bg-red-500',
  },
  '/pagamentos-fabricas': {
    label: 'Pagamentos Fábricas',
    group: 'Contas a Pagar',
    dot: 'bg-red-500',
  },

  // ---- Financeiro › Contas a Receber ----
  '/contas-a-receber': {
    label: 'Consulta (Receber)',
    group: 'Contas a Receber',
    dot: 'bg-green-500',
  },
  '/dash-contas-a-receber': {
    label: 'Dashboard (Receber)',
    group: 'Contas a Receber',
    dot: 'bg-green-500',
  },
  '/fluxo-caixa': {
    label: 'Fluxo de Caixa',
    group: 'Contas a Receber',
    dot: 'bg-green-500',
  },
  '/dash-inadimplencia': {
    label: 'Dashboard Inadimplência',
    group: 'Contas a Receber',
    dot: 'bg-green-500',
  },
  '/previsao-recebimento': {
    label: 'Previsão de Recebimento',
    group: 'Contas a Receber',
    dot: 'bg-emerald-500',
  },
  '/metas-inadimplencia': {
    label: 'Metas Inadimplência',
    group: 'Contas a Receber',
    dot: 'bg-green-500',
  },
  '/esteira-protesto': {
    label: 'Esteira de Protesto',
    group: 'Contas a Receber',
    dot: 'bg-green-500',
  },
  '/call-center': {
    label: 'Call Center',
    group: 'Contas a Receber',
    dot: 'bg-green-500',
  },
  '/batida-carteira': {
    label: 'Batida de Carteira',
    group: 'Contas a Receber',
    dot: 'bg-green-500',
  },
  '/solicitacao-baixa': {
    label: 'Solicitação de Baixa',
    group: 'Contas a Receber',
    dot: 'bg-green-500',
  },
  '/remessa-boletos': {
    label: 'Envio de Remessa',
    group: 'Contas a Receber',
    dot: 'bg-green-500',
  },
  '/retorno-boleto': {
    label: 'Retorno Boleto',
    group: 'Contas a Receber',
    dot: 'bg-green-500',
  },
  '/receita-financeira': {
    label: 'Receita Financeira',
    group: 'Contas a Receber',
    dot: 'bg-green-500',
  },

  // ---- Financeiro › demais ----
  '/conciliacao': {
    label: 'Conciliação',
    group: 'Conciliação',
    dot: 'bg-blue-500',
  },
  '/pro-labore': {
    label: 'Pró-labore',
    group: 'Conciliação',
    dot: 'bg-purple-500',
  },
  '/conciliacao-stone': {
    label: 'Conciliação Stone',
    group: 'Conciliação',
    dot: 'bg-blue-500',
  },
  '/fluxo-caixa-ext': {
    label: 'Extrato Bancário',
    group: 'Conciliação',
    dot: 'bg-blue-500',
  },
  '/new-extrato-bancario': {
    label: 'New Extrato Bancário',
    group: 'Conciliação',
    dot: 'bg-blue-500',
  },
  '/dr-ygor/extratos-bancarios': {
    label: 'Dr Ygor · Extratos',
    group: 'Dr Ygor',
    dot: 'bg-cyan-500',
  },
  '/dre': {
    label: 'DRE',
    group: 'Financeiro',
    dot: 'bg-purple-500',
  },

  // ---- Financeiro › Fiscal ----
  '/manifestacao-destinatario': {
    label: 'Manifestação · Pendentes',
    group: 'Fiscal',
    dot: 'bg-amber-500',
  },
  '/fiscal/escrituracao-por-empresa': {
    label: 'Manifestação · Painel',
    group: 'Fiscal',
    dot: 'bg-amber-500',
  },

  // ---- Solicitações Crosby ----
  '/solicitacoes-crosby': {
    label: 'Solicitações Crosby',
    group: 'Solicitações Crosby',
    dot: 'bg-orange-500',
  },
  '/solicitacoes-crosby/compras-manutencao': {
    label: 'Compras & Manutenção',
    group: 'Solicitações Crosby',
    dot: 'bg-orange-500',
  },
  '/formulario-solicitacoes': {
    label: 'Formulário de Solicitações',
    group: 'Solicitações Crosby',
    dot: 'bg-orange-500',
  },
  '/minhas-solicitacoes': {
    label: 'Minhas Solicitações',
    group: 'Solicitações Crosby',
    dot: 'bg-orange-500',
  },
  '/tecnologia/chamados-dryland': {
    label: 'Chamados Dryland',
    group: 'Solicitações Crosby',
    dot: 'bg-orange-500',
  },

  // ---- RH ----
  '/rh/vagas': {
    label: 'Vagas & Banco de Talentos',
    group: 'RH',
    dot: 'bg-blue-500',
  },

  // ---- Showroom ----
  '/showroom': {
    label: 'Showroom',
    group: 'Showroom',
    dot: 'bg-emerald-500',
  },

  // ---- Clientes ----
  '/cadastrar-cliente': {
    label: 'Cadastrar Cliente',
    group: 'Clientes',
    dot: 'bg-teal-500',
  },
  '/consulta-cliente': {
    label: 'Consulta Cliente',
    group: 'Clientes',
    dot: 'bg-teal-500',
  },
  '/clientes-totvs': {
    label: 'Clientes TOTVS',
    group: 'Clientes',
    dot: 'bg-teal-500',
  },
  '/creditos-clientes': {
    label: 'Créditos Clientes',
    group: 'Clientes',
    dot: 'bg-teal-500',
  },
  '/top-clientes': {
    label: 'Top Clientes',
    group: 'Clientes',
    dot: 'bg-teal-500',
  },

  // ---- Painel de Vendas ----
  '/painel-vendas': {
    label: 'Painel de Vendas',
    group: 'Comercial',
    dot: 'bg-sky-500',
  },
  '/crm-vendas': {
    label: 'CRM de Vendas',
    group: 'Comercial',
    dot: 'bg-sky-500',
  },
  '/new-forecast': {
    label: 'New Forecast',
    group: 'Comercial',
    dot: 'bg-sky-500',
  },
  '/forecast': {
    label: 'Forecast',
    group: 'Financeiro',
    dot: 'bg-fuchsia-500',
  },
  '/forecast-corte': {
    label: 'Corte de custo',
    group: 'Financeiro',
    dot: 'bg-red-500',
  },
  '/mix-canais': {
    label: 'Mix de Canais',
    group: 'Comercial',
    dot: 'bg-sky-500',
  },
  '/crm/competicao': {
    label: 'Painel Competição',
    group: 'Comercial',
    dot: 'bg-sky-500',
  },
  '/ranking-compras-franquias': {
    label: 'Compras Franquias (Sellin)',
    group: 'Comercial',
    dot: 'bg-sky-500',
  },

  // ---- Multimarcas ----
  '/inadimplentes-multimarcas': {
    label: 'Inadimplentes Multimarcas',
    group: 'Multimarcas',
    dot: 'bg-purple-500',
  },
  '/minhas-solicitacoes-baixa': {
    label: 'Minhas Solicit. Baixa',
    group: 'Multimarcas',
    dot: 'bg-purple-500',
  },
  '/titulos-clientes': {
    label: 'Portal de Títulos MTM',
    group: 'Multimarcas',
    dot: 'bg-purple-500',
  },
  '/clientes-mtm': {
    label: 'Clientes MTM',
    group: 'Multimarcas',
    dot: 'bg-purple-500',
  },
  '/analise-credito-mtm': {
    label: 'Análise de Crédito MTM',
    group: 'Multimarcas',
    dot: 'bg-purple-500',
  },

  // ---- Minha Franquia ----
  '/contas-pagar-franquias': {
    label: 'Portal de Títulos',
    group: 'Minha Franquia',
    dot: 'bg-amber-500',
  },
  '/voucher-usage': {
    label: 'Vouchers',
    group: 'Minha Franquia',
    dot: 'bg-amber-500',
  },
  '/notas-fiscais': {
    label: 'Notas Fiscais',
    group: 'Minha Franquia',
    dot: 'bg-amber-500',
  },
  '/consulta-nfs': {
    label: 'Consulta NFs',
    group: 'Minha Franquia',
    dot: 'bg-amber-500',
  },
  '/aniversariantes-franquia': {
    label: 'Aniversariantes',
    group: 'Minha Franquia',
    dot: 'bg-amber-500',
  },
  '/pos-vendas-franquia': {
    label: 'Pós-Vendas',
    group: 'Minha Franquia',
    dot: 'bg-amber-500',
  },
  '/clientes-cashback-franquia': {
    label: 'Clientes com Cashback',
    group: 'Minha Franquia',
    dot: 'bg-amber-500',
  },
  '/clientes-inativos-franquia': {
    label: 'Clientes Inativos',
    group: 'Minha Franquia',
    dot: 'bg-amber-500',
  },

  // ---- Varejo ----
  '/dashboard-varejo': {
    label: 'Dashboard Varejo',
    group: 'Varejo',
    dot: 'bg-green-500',
  },
  '/metas-varejo': {
    label: 'Metas Varejo',
    group: 'Varejo',
    dot: 'bg-green-500',
  },
  '/titulos-clientes-varejo': {
    label: 'Portal de Títulos Varejo',
    group: 'Varejo',
    dot: 'bg-green-500',
  },
  '/voucher-varejo': {
    label: 'Voucher Varejo',
    group: 'Varejo',
    dot: 'bg-green-500',
  },
  '/promocoes': {
    label: 'Promoções',
    group: 'Varejo',
    dot: 'bg-green-500',
  },
  '/promocoes/valores': {
    label: 'Preço Promocional (Excel)',
    group: 'Varejo',
    dot: 'bg-green-500',
  },
  '/credev-varejo': {
    label: 'CREDEV Varejo',
    group: 'Varejo',
    dot: 'bg-green-500',
  },

  // ---- Varejo › BlueCred ----
  '/dashboard-bluecred': {
    label: 'Dashboard BlueCred',
    group: 'BlueCred',
    dot: 'bg-blue-500',
  },
  '/cobranca-bluecard': {
    label: 'Cobrança BlueCard',
    group: 'BlueCred',
    dot: 'bg-blue-500',
  },
  '/inadimplencia-bluecred': {
    label: 'Inadimplência BlueCred',
    group: 'BlueCred',
    dot: 'bg-blue-500',
  },
  '/documento-bluecred': {
    label: 'Documentos Bluecred',
    group: 'BlueCred',
    dot: 'bg-blue-500',
  },
  '/clientes-bluecred': {
    label: 'Clientes Bluecred',
    group: 'BlueCred',
    dot: 'bg-blue-500',
  },
  '/antecipacao-bluecred': {
    label: 'Antecipação BlueCred',
    group: 'BlueCred',
    dot: 'bg-blue-500',
  },

  // ---- Marketing ----
  '/bluecard/leads': {
    label: 'BlueCard Leads',
    group: 'Marketing',
    dot: 'bg-pink-500',
  },
  '/crosby-bot': {
    label: 'Crosby Bot',
    group: 'Marketing',
    dot: 'bg-pink-500',
  },

  // ---- Revenda ----
  '/inadimplentes-revenda': {
    label: 'Inadimplentes Revenda',
    group: 'Revenda',
    dot: 'bg-blue-500',
  },

  // ---- Franquias ----
  '/compras-franquias': {
    label: 'Compras Franquias',
    group: 'Franquias',
    dot: 'bg-amber-500',
  },
  '/inadimplentes-franquias': {
    label: 'Inadimplentes Franquias',
    group: 'Franquias',
    dot: 'bg-amber-500',
  },
  '/estoque/expedicao-showroom': {
    label: 'Expedição Franquias',
    group: 'Franquias',
    dot: 'bg-amber-500',
  },

  // ---- Expedição ----
  '/duplicata-vendas': {
    label: 'Duplicata de Vendas',
    group: 'Expedição',
    dot: 'bg-teal-500',
  },

  // ---- Antecipações ----
  '/faturas-clientes-antecipacao': {
    label: 'Faturas Antecipação',
    group: 'Antecipações',
    dot: 'bg-amber-500',
  },
  '/nf-clientes-antecipacao': {
    label: 'NFs Antecipação',
    group: 'Antecipações',
    dot: 'bg-amber-500',
  },
  '/comprovantes-antecipacao': {
    label: 'Comprovantes Antecipação',
    group: 'Antecipações',
    dot: 'bg-amber-500',
  },
  '/clientes-antecipacao': {
    label: 'Clientes Antecipação',
    group: 'Antecipações',
    dot: 'bg-amber-500',
  },
  '/licitacao-titulos': {
    label: 'Licitação de Títulos',
    group: 'Antecipações',
    dot: 'bg-amber-500',
  },
  '/solicitacoes-remessa': {
    label: 'Solicitações de Remessa',
    group: 'Antecipações',
    dot: 'bg-amber-500',
  },
  '/minhas-remessas': {
    label: 'Minhas Remessas',
    group: 'Antecipações',
    dot: 'bg-amber-500',
  },

  // ---- Recuperação de Crédito ----
  '/recuperacao-credito': {
    label: 'Recuperação de Crédito',
    group: 'Recuperação de Crédito',
    dot: 'bg-red-500',
  },

  // ---- Tecnologia ----
  '/tecnologia/controle-chip': {
    label: 'Controle de Chip',
    group: 'Tecnologia',
    dot: 'bg-cyan-500',
  },
  '/tecnologia/inventario-patrimonio': {
    label: 'Inventário de Patrimônio',
    group: 'Tecnologia',
    dot: 'bg-cyan-500',
  },
  '/tecnologia/etiquetas-preco': {
    label: 'Etiquetas de Preço',
    group: 'Tecnologia',
    dot: 'bg-cyan-500',
  },
  '/tecnologia/cotacao-compras': {
    label: 'Cotação de Compras',
    group: 'Tecnologia',
    dot: 'bg-cyan-500',
  },
  '/tecnologia/monitoramento-totvs': {
    label: 'Monitoramento TOTVS',
    group: 'Tecnologia',
    dot: 'bg-cyan-500',
  },
  '/tecnologia/clientes-por-empresa': {
    label: 'Clientes por Filial',
    group: 'Tecnologia',
    dot: 'bg-cyan-500',
  },
  '/tecnologia/criar-vouchers': {
    label: 'Criar Vouchers',
    group: 'Tecnologia',
    dot: 'bg-cyan-500',
  },

  // ---- Administração ----
  '/painel-admin': {
    label: 'Painel Admin',
    group: 'Administração',
    dot: 'bg-red-500',
  },
  '/gerenciador-acessos': {
    label: 'Gerenciador de Acessos',
    group: 'Administração',
    dot: 'bg-red-500',
  },
  '/gerenciador-avisos': {
    label: 'Gerenciador de Avisos',
    group: 'Administração',
    dot: 'bg-red-500',
  },
  '/api-claude': {
    label: 'API Claude',
    group: 'Administração',
    dot: 'bg-red-500',
  },
  '/crosby-manage': {
    label: 'Crosby Manage',
    group: 'Administração',
    dot: 'bg-red-500',
  },

  // ---- Ranking ----
  '/ranking-faturamento': {
    label: 'Ranking Faturamento',
    group: 'Ranking',
    dot: 'bg-yellow-500',
  },
};

// Teto de abas abertas. Cada aba fica montada para preservar filtros e
// resultados, então sem limite o consumo de memória e de consultas cresce
// sem parar. Ao passar do teto, a aba usada há mais tempo é descartada.
const MAX_TABS = 10;

// As abas abertas ficam no sessionStorage: sobrevivem ao F5 e à navegação,
// e são descartadas quando o usuário fecha a aba do navegador. Guardamos
// apenas os caminhos — nenhum dado de página — então cada tela refaz suas
// consultas do zero ao recarregar.
function readStoredTabs() {
  try {
    const raw = sessionStorage.getItem(TABS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.tabs)) return null;
    // Ignora rotas que não existem mais (ex.: página removida num deploy)
    const tabs = parsed.tabs.filter((path) => TABBED_PAGES[path]);
    if (tabs.length === 0) return null;
    const activeTab = tabs.includes(parsed.activeTab)
      ? parsed.activeTab
      : tabs[tabs.length - 1];
    return { tabs, activeTab };
  } catch {
    // Modo anônimo / storage bloqueado: segue só com as abas em memória
    return null;
  }
}

function buildInitialState(pathname) {
  const stored = readStoredTabs();
  let tabs = stored ? [...stored.tabs] : [];
  let activeTab = stored ? stored.activeTab : null;

  // A URL manda: a página que o usuário está vendo é a aba ativa.
  if (TABBED_PAGES[pathname]) {
    if (!tabs.includes(pathname)) tabs.push(pathname);
    activeTab = pathname;
  }

  // Aplica o teto também na restauração — o storage pode ter vindo de uma
  // sessão anterior ao limite. Mantém as mais recentes e a ativa.
  if (tabs.length > MAX_TABS) {
    tabs = tabs.slice(-MAX_TABS);
    if (activeTab && !tabs.includes(activeTab)) tabs[0] = activeTab;
  }

  if (activeTab && !tabs.includes(activeTab)) {
    activeTab = tabs.length > 0 ? tabs[tabs.length - 1] : null;
  }

  return { tabs, activeTab };
}

const TabContext = createContext(null);

// A página dentro de uma aba sabe se é a que está na frente. Fora de aba (rota
// normal) o valor é null e a página se considera ativa.
export const AbaPaginaContext = createContext(null);
/** true quando a página está visível (aba da frente, ou página sem aba). */
export function useAbaAtiva() {
  const v = useContext(AbaPaginaContext);
  return v === null ? true : v;
}
/** Roda `fn` toda vez que a aba volta para a frente (não roda na primeira montagem). */
export function useAoAtivarAba(fn) {
  const ativa = useAbaAtiva();
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const antes = useRef(ativa);
  useEffect(() => {
    if (ativa && !antes.current) fnRef.current?.();
    antes.current = ativa;
  }, [ativa]);
}

export function TabProvider({ children }) {
  const { pathname, search } = useLocation();
  // parâmetros da URL de cada aba que os guarda (path -> "?chave=…")
  const urlRef = useRef(new Map());
  if (TABBED_PAGES[pathname]?.guardaUrl) urlRef.current.set(pathname, search || '');
  /** Para onde ir ao abrir a aba: o caminho dela + os parâmetros que ela guardou. */
  const destinoDaAba = useCallback((path) => (TABBED_PAGES[path]?.guardaUrl ? `${path}${urlRef.current.get(path) || ''}` : path), []);
  /** Os parâmetros guardados da aba (o que ela enxerga enquanto está em segundo plano). */
  const urlGuardada = useCallback((path) => urlRef.current.get(path) || '', []);
  // Restaura as abas da sessão e já abre a da URL atual — evita renderizar
  // a tela vazia por um frame quando se entra direto numa página.
  const [initialState] = useState(() => buildInitialState(pathname));
  const [tabs, setTabs] = useState(initialState.tabs);
  const [activeTab, setActiveTab] = useState(initialState.activeTab);
  // Aba descartada pelo limite, para avisar o usuário por alguns segundos
  const [evictedLabel, setEvictedLabel] = useState(null);

  // Espelho síncrono de `tabs` e ordem de uso (path -> nº de acesso).
  // Ficam em ref para o openTab não precisar se recriar a cada mudança.
  const tabsRef = useRef(initialState.tabs);
  const usageRef = useRef(new Map());
  const usageSeqRef = useRef(0);
  const seededRef = useRef(false);
  if (!seededRef.current) {
    seededRef.current = true;
    initialState.tabs.forEach((path, i) => usageRef.current.set(path, i + 1));
    usageSeqRef.current = initialState.tabs.length;
  }

  const touch = useCallback((path) => {
    usageSeqRef.current += 1;
    usageRef.current.set(path, usageSeqRef.current);
  }, []);

  useEffect(() => {
    try {
      if (tabs.length === 0) {
        sessionStorage.removeItem(TABS_STORAGE_KEY);
      } else {
        sessionStorage.setItem(
          TABS_STORAGE_KEY,
          JSON.stringify({ tabs, activeTab }),
        );
      }
    } catch {
      // Sem storage disponível — as abas continuam funcionando em memória
    }
  }, [tabs, activeTab]);

  const openTab = useCallback(
    (path) => {
      if (!TABBED_PAGES[path]) return;
      touch(path);
      setActiveTab(path);

      const current = tabsRef.current;
      if (current.includes(path)) return;

      let next = [...current, path];
      if (next.length > MAX_TABS) {
        // Descarta a aba usada há mais tempo — nunca a que acabou de abrir, nem
        // (enquanto houver outra) as que têm trabalho em andamento (naoDescartar)
        const outras = next.filter((t) => t !== path);
        const livres = outras.filter((t) => !TABBED_PAGES[t]?.naoDescartar);
        const victim = (livres.length ? livres : outras).reduce((oldest, t) =>
          (usageRef.current.get(t) ?? 0) < (usageRef.current.get(oldest) ?? 0)
            ? t
            : oldest,
        );
        usageRef.current.delete(victim);
        urlRef.current.delete(victim);
        next = next.filter((t) => t !== victim);
        setEvictedLabel(TABBED_PAGES[victim]?.label ?? null);
      }

      tabsRef.current = next;
      setTabs(next);
    },
    [touch],
  );

  const closeTab = useCallback((path) => {
    const next = tabsRef.current.filter((t) => t !== path);
    tabsRef.current = next;
    usageRef.current.delete(path);
    urlRef.current.delete(path);
    setTabs(next);
    setActiveTab((current) => {
      if (current !== path) return current;
      return next.length > 0 ? next[next.length - 1] : null;
    });
  }, []);

  const closeAllTabs = useCallback(() => {
    tabsRef.current = [];
    usageRef.current.clear();
    urlRef.current.clear();
    setTabs([]);
    setActiveTab(null);
  }, []);

  const switchTab = useCallback(
    (path) => {
      touch(path);
      setActiveTab(path);
    },
    [touch],
  );

  // O aviso de aba descartada some sozinho
  useEffect(() => {
    if (!evictedLabel) return undefined;
    const timer = setTimeout(() => setEvictedLabel(null), 5000);
    return () => clearTimeout(timer);
  }, [evictedLabel]);

  const isTabbedPath = useCallback((path) => {
    return !!TABBED_PAGES[path];
  }, []);

  // Qualquer navegação para uma página com aba abre/ativa a aba —
  // seja pela Sidebar, por um link interno ou pela URL direta/refresh.
  useEffect(() => {
    if (TABBED_PAGES[pathname]) {
      openTab(pathname);
    }
  }, [pathname, openTab]);

  const isTabMode = tabs.length > 0;

  return (
    <TabContext.Provider
      value={{
        tabs,
        activeTab,
        openTab,
        closeTab,
        closeAllTabs,
        switchTab,
        isTabMode,
        isTabbedPath,
        destinoDaAba,
        urlGuardada,
        evictedLabel,
        MAX_TABS,
        TABBED_PAGES,
      }}
    >
      {children}
    </TabContext.Provider>
  );
}

export function useTabContext() {
  return useContext(TabContext);
}

export { TABBED_PAGES, MAX_TABS };
