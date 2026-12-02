import React, { Suspense, lazy } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { useTabContext, AbaPaginaContext } from './TabContext';
import LoadingSpinner from '../LoadingSpinner';

// Páginas do HeadCoach que servem mais de uma rota (a etapa / a origem vem por prop)
const HcCaixa = lazy(() => import('../../pages/HcCaixa'));
const FaturamentoPedido = lazy(() => import('../../pages/FaturamentoPedido'));
const HcCaixaAbertura = () => <HcCaixa etapa="abertura" />;
const HcCaixaContagem = () => <HcCaixa etapa="contagem" />;
const HcCaixaFechamento = () => <HcCaixa etapa="fechamento" />;
const FaturamentoBrejinho = () => <FaturamentoPedido origem="brejinho" />;

// Componente de cada página que abre em aba.
// As chaves precisam bater com as de TABBED_PAGES (TabContext).
const PAGE_COMPONENTS = {
  // ---- HeadCoach ----
  '/headcoach/caixa/abertura': HcCaixaAbertura,
  '/headcoach/caixa/contagem': HcCaixaContagem,
  '/headcoach/caixa/fechamento': HcCaixaFechamento,
  '/headcoach/caixa/historico': lazy(() => import('../../pages/HcCaixaHistorico')),
  '/headcoach/transacoes': lazy(() => import('../../pages/HcTransacoes')),
  '/headcoach/clientes': lazy(() => import('../../pages/HcClientes')),
  '/headcoach/contas-receber': lazy(() => import('../../pages/HcContasReceber')),
  '/headcoach/contas-pagar': lazy(() => import('../../pages/HcContasPagar')),
  '/headcoach/liberacao-pagamento': lazy(() => import('../../pages/HcLiberacaoPagamento')),
  '/headcoach/contas-fixas-lojas': lazy(() => import('../../pages/ContasFixasLojas')),
  '/headcoach/saldos-clientes': lazy(() => import('../../pages/HcSaldosClientes')),
  '/headcoach/cancelamento-transacao': lazy(() => import('../../pages/CancelamentoTransacao')),
  '/headcoach/liberacao-desconto': lazy(() => import('../../pages/LiberacaoDesconto')),
  '/headcoach/registro-fiscal': lazy(() => import('../../pages/HcRegistroFiscal')),
  '/headcoach/limite-clientes': lazy(() => import('../../pages/HcLimiteClientes')),
  '/expedicao/pedidos-venda': lazy(() => import('../../pages/PedidosVenda')),
  '/expedicao/faturamento': FaturamentoPedido,
  '/transferencias-mercadoria': lazy(() => import('../../pages/TransferenciasMercadoria')),
  '/expedicao/brejinho/pedidos': lazy(() => import('../../pages/BrejinhoPedidos')),
  '/expedicao/brejinho/faturamento': FaturamentoBrejinho,
  '/tecnologia/pdv-crosby': lazy(() => import('../../pages/PDVCrosby')),
  '/varejo/transferencia-lojas': lazy(() => import('../../pages/TransferenciaVarejo')),
  '/varejo/recebimento-mercadoria': lazy(() => import('../../pages/RecebimentoMercadoria')),
  '/balanco-rfid/arquivos': lazy(() => import('../../pages/BalancoRfidArquivos')),
  '/headcoach/estoque': lazy(() => import('../../pages/HcEstoque')),
  '/headcoach/estoque-dryland': lazy(() => import('../../pages/EstoqueDryland')),
  '/headcoach/api': lazy(() => import('../../pages/HcApiDocs')),


  // ---- Financeiro › Contas a Pagar ----
  '/contas-a-pagar': lazy(() => import('../../pages/ContasAPagar')),
  '/dash-contas-a-pagar': lazy(() => import('../../pages/DashContasAPagar')),
  '/emprestimos': lazy(() => import('../../pages/Emprestimos')),
  '/despesa-filial': lazy(() => import('../../pages/DespesaFilial')),
  '/despesas-fixas': lazy(() => import('../../pages/DespesasFixas')),
  '/despesas-industria': lazy(() => import('../../pages/DespesasIndustria')),
  '/renegociacoes': lazy(() => import('../../pages/Renegociacoes')),
  '/cto': lazy(() => import('../../pages/CTO')),
  '/liberacao-pagamento': lazy(() => import('../../pages/LiberacaoPagamento')),
  '/pagamentos-fabricas': lazy(() => import('../../pages/PagamentosFabricas')),

  // ---- Financeiro › Contas a Receber ----
  '/contas-a-receber': lazy(() => import('../../pages/ContasAReceber')),
  '/dash-contas-a-receber': lazy(
    () => import('../../pages/DashContasAReceber'),
  ),
  '/fluxo-caixa': lazy(() => import('../../pages/FluxoCaixa')),
  '/dash-inadimplencia': lazy(() => import('../../pages/DashInadimplencia')),
  '/metas-inadimplencia': lazy(() => import('../../pages/MetasInadimplencia')),
  '/esteira-protesto': lazy(() => import('../../pages/EsteiraProtesto')),
  '/call-center': lazy(() => import('../../pages/CallCenter')),
  '/batida-carteira': lazy(() => import('../../pages/BatidaCarteira')),
  '/solicitacao-baixa': lazy(() => import('../../pages/SolicitacaoBaixa')),
  '/remessa-boletos': lazy(() => import('../../pages/RemessaBoletos')),
  '/retorno-boleto': lazy(() => import('../../pages/RetornoBoleto')),
  '/receita-financeira': lazy(() => import('../../pages/ReceitaFinanceira')),

  // ---- Financeiro › demais ----
  '/conciliacao': lazy(() => import('../../pages/Conciliacao')),
  '/pro-labore': lazy(() => import('../../pages/ProLabore')),
  '/conciliacao-stone': lazy(() => import('../../pages/ConciliacaoStone')),
  '/fluxo-caixa-ext': lazy(() => import('../../pages/FluxoCaixaExt')),
  '/new-extrato-bancario': lazy(() => import('../../pages/NewExtratoBancario')),
  '/dr-ygor/extratos-bancarios': lazy(() => import('../../pages/DrYgorExtratosBancarios')),
  '/dre': lazy(() => import('../../pages/DRE')),

  // ---- Financeiro › Fiscal ----
  '/manifestacao-destinatario': lazy(
    () => import('../../pages/ManifestacaoDestinatario'),
  ),
  '/fiscal/escrituracao-por-empresa': lazy(
    () => import('../../pages/EscrituracaoPorEmpresa'),
  ),

  // ---- Solicitações Crosby ----
  '/solicitacoes-crosby': lazy(() => import('../../pages/SolicitacoesCrosby')),
  '/solicitacoes-crosby/compras-manutencao': lazy(
    () => import('../../pages/SolicitacoesCrosbyComprasManutencao'),
  ),
  '/formulario-solicitacoes': lazy(
    () => import('../../pages/FormularioSolicitacoes'),
  ),
  '/minhas-solicitacoes': lazy(() => import('../../pages/MinhasSolicitacoes')),
  '/tecnologia/chamados-dryland': lazy(
    () => import('../../pages/ChamadosDryland'),
  ),

  // ---- RH ----
  '/rh/vagas': lazy(() => import('../../pages/rh/Vagas')),

  // ---- Showroom ----
  '/showroom': lazy(() => import('../../pages/Showroom')),

  // ---- Clientes ----
  '/cadastrar-cliente': lazy(() => import('../../pages/CadastrarCliente')),
  '/consulta-cliente': lazy(() => import('../../pages/ConsultaCliente')),
  '/clientes-totvs': lazy(() => import('../../pages/ClientesTotvs')),
  '/creditos-clientes': lazy(() => import('../../pages/CreditosClientes')),
  '/top-clientes': lazy(() => import('../../pages/TopClientes')),

  // ---- Comercial ----
  '/painel-vendas': lazy(() => import('../../pages/PainelVendas')),
  '/crm-vendas': lazy(() => import('../../pages/CRMVendas')),
  '/new-forecast': lazy(() => import('../../pages/NewForecast')),
  '/forecast': lazy(() => import('../../pages/Forecast')),
  '/forecast-corte': lazy(() => import('../../pages/CorteCustoForecast')),
  '/mix-canais': lazy(() => import('../../pages/MixCanais')),
  '/crm/competicao': lazy(() => import('../../pages/PainelCompeticao')),
  '/ranking-compras-franquias': lazy(
    () => import('../../pages/RankingComprasFranquias'),
  ),

  // ---- Multimarcas ----
  '/inadimplentes-multimarcas': lazy(
    () => import('../../pages/InadimplentesMultimarcas'),
  ),
  '/minhas-solicitacoes-baixa': lazy(
    () => import('../../pages/MinhasSolicitacoesBaixa'),
  ),
  '/titulos-clientes': lazy(() => import('../../pages/TitulosClientes')),
  '/clientes-mtm': lazy(() => import('../../pages/ClientesMTM')),
  '/analise-credito-mtm': lazy(
    () => import('../../pages/AnaliseCreditoMultimarcas'),
  ),

  // ---- Minha Franquia ----
  '/contas-pagar-franquias': lazy(
    () => import('../../pages/ContasPagarFranquias'),
  ),
  '/voucher-usage': lazy(() => import('../../pages/VoucherUsage')),
  '/notas-fiscais': lazy(() => import('../../pages/NotasFiscais')),
  '/consulta-nfs': lazy(() => import('../../pages/ConsultaNFs')),
  '/aniversariantes-franquia': lazy(
    () => import('../../pages/AniversariantesFranquia'),
  ),
  '/pos-vendas-franquia': lazy(() => import('../../pages/PosVendasFranquia')),
  '/clientes-cashback-franquia': lazy(
    () => import('../../pages/ClientesCashbackFranquia'),
  ),
  '/clientes-inativos-franquia': lazy(
    () => import('../../pages/ClientesInativosFranquia'),
  ),

  // ---- Varejo ----
  '/dashboard-varejo': lazy(() => import('../../pages/DashboardVarejo')),
  '/metas-varejo': lazy(() => import('../../pages/MetasVarejo')),
  '/titulos-clientes-varejo': lazy(
    () => import('../../pages/TitulosClientesVarejo'),
  ),
  '/voucher-varejo': lazy(() => import('../../pages/VoucherVarejo')),
  '/promocoes': lazy(() => import('../../pages/Promocoes')),
  '/promocoes/valores': lazy(() => import('../../pages/PromocaoValores')),
  '/credev-varejo': lazy(() => import('../../pages/CredevVarejo')),

  // ---- Varejo › BlueCred ----
  '/dashboard-bluecred': lazy(() => import('../../pages/DashboardBluecred')),
  '/cobranca-bluecard': lazy(() => import('../../pages/CobrancaBluecard')),
  '/inadimplencia-bluecred': lazy(() => import('../../pages/InadimplenciaBluecred')),
  '/documento-bluecred': lazy(() => import('../../pages/DocumentoBluecred')),
  '/clientes-bluecred': lazy(() => import('../../pages/ClientesBluecred')),
  '/antecipacao-bluecred': lazy(() => import('../../pages/AntecipacaoBoletos')),

  // ---- Marketing ----
  '/bluecard/leads': lazy(() => import('../../pages/BluecardLeads')),
  '/crosby-bot': lazy(() => import('../../pages/CrosbyBot')),

  // ---- Revenda ----
  '/inadimplentes-revenda': lazy(
    () => import('../../pages/InadimplentesRevenda'),
  ),

  // ---- Franquias ----
  '/compras-franquias': lazy(() => import('../../pages/ComprasFranquias')),
  '/inadimplentes-franquias': lazy(
    () => import('../../pages/InadimplentesFranquias'),
  ),
  '/estoque/expedicao-showroom': lazy(
    () => import('../../pages/ExpedicaoShowroom'),
  ),

  // ---- Expedição ----
  '/duplicata-vendas': lazy(() => import('../../pages/DuplicataVendas')),

  // ---- Antecipações ----
  '/faturas-clientes-antecipacao': lazy(
    () => import('../../pages/FaturasClientesConfianca'),
  ),
  '/nf-clientes-antecipacao': lazy(
    () => import('../../pages/NotasFiscaisClientesConfianca'),
  ),
  '/comprovantes-antecipacao': lazy(
    () => import('../../pages/ComprovantesConfianca'),
  ),
  '/clientes-antecipacao': lazy(() => import('../../pages/ClientesConfianca')),
  '/licitacao-titulos': lazy(() => import('../../pages/LicitacaoTitulos')),
  '/solicitacoes-remessa': lazy(
    () => import('../../pages/SolicitacoesRemessa'),
  ),
  '/minhas-remessas': lazy(() => import('../../pages/MinhasRemessas')),

  // ---- Recuperação de Crédito ----
  '/recuperacao-credito': lazy(() => import('../../pages/RecuperacaoCredito')),

  // ---- Tecnologia ----
  '/tecnologia/controle-chip': lazy(() => import('../../pages/ControleChips')),
  '/tecnologia/inventario-patrimonio': lazy(
    () => import('../../pages/InventarioPatrimonio'),
  ),
  '/tecnologia/etiquetas-preco': lazy(
    () => import('../../pages/EtiquetasPreco'),
  ),
  '/tecnologia/cotacao-compras': lazy(
    () => import('../../pages/CotacaoCompras'),
  ),
  '/tecnologia/monitoramento-totvs': lazy(
    () => import('../../pages/MonitoramentoTotvs'),
  ),
  '/tecnologia/clientes-por-empresa': lazy(
    () => import('../../pages/ClientesPorEmpresa'),
  ),
  '/tecnologia/criar-vouchers': lazy(() => import('../../pages/CriarVouchers')),

  // ---- Administração ----
  '/painel-admin': lazy(() => import('../../pages/PainelAdmin')),
  '/gerenciador-acessos': lazy(() => import('../../pages/GerenciadorAcessos')),
  '/gerenciador-avisos': lazy(() => import('../../pages/GerenciadorAvisos')),
  '/api-claude': lazy(() => import('../../pages/ApiClaude')),
  '/crosby-manage': lazy(() => import('../../pages/CrosbyManage')),

  // ---- Ranking ----
  '/ranking-faturamento': lazy(() => import('../../pages/RankingFaturamento')),
};

export default function TabContainer() {
  const { tabs, activeTab, TABBED_PAGES, urlGuardada } = useTabContext();
  const location = useLocation();

  if (tabs.length === 0) return null;

  return (
    <>
      {tabs.map((path) => {
        const Component = PAGE_COMPONENTS[path];
        if (!Component) return null;
        // a página só está "na frente" quando é a aba ativa E a URL é a dela
        const naFrente = path === activeTab && location.pathname === path;
        // Página que usa parâmetros na URL: em segundo plano continua vendo os
        // dela (o pedido aberto), não a URL da página que está na frente.
        const pagina = TABBED_PAGES[path]?.guardaUrl ? (
          <Routes location={naFrente ? location : { pathname: path, search: urlGuardada(path), hash: '', state: null, key: path }}>
            <Route path="*" element={<Component />} />
          </Routes>
        ) : (
          <Component />
        );
        return (
          <div
            key={path}
            style={{ display: path === activeTab ? 'block' : 'none' }}
            className="flex-1 min-h-0 overflow-auto"
          >
            <Suspense
              fallback={
                <div className="flex items-center justify-center py-20">
                  <LoadingSpinner size="lg" text="Carregando..." />
                </div>
              }
            >
              <AbaPaginaContext.Provider value={naFrente}>{pagina}</AbaPaginaContext.Provider>
            </Suspense>
          </div>
        );
      })}
    </>
  );
}

export { PAGE_COMPONENTS };
