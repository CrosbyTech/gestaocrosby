import React, { useState, useCallback, memo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { useTabContext } from './AppTabs/TabContext';
import {
  BracketsCurly,
  Knife,
  UserGear,
  Plugs,
  ArrowsLeftRight,
  X,
  Money,
  ShoppingBag,
  Receipt,
  ListMagnifyingGlass,
  Database,
  CashRegister,
  LockOpen,
  LockKey,
  HandCoins,
  Prohibit,
  Percent,
  FileText,
  Calendar,
  CalendarCheck,
  ChartLineUp,
  CheckCircle,
  Megaphone,
  CreditCard,
  Barcode,
  ArrowUUpLeft,
  Truck,
  Storefront,
  Buildings,
  TrendUp,
  Trophy,
  Users,
  ShoppingCart,
  CaretDown,
  CaretRight,
  Folder,
  Shield,
  House,
  Bank,
  Eye,
  ChartBar,
  Target,
  IdentificationCard,
  AddressBook,
  CurrencyDollar,
  SquaresFour,
  SpotifyLogo,
  Article,
  ClipboardText,
  Handshake,
  Wallet,
  Clock,
  Package,
  Ticket,
  WhatsappLogo,
  DeviceMobile,
  Cpu,
  ChartPieSlice,
  Cake,
  Headset,
  Coins,
  ArrowCounterClockwise,
  Briefcase,
  IdentificationBadge,
  Gavel,
  Broadcast,
  Tag,
  WifiHigh,
  Gear,
  Scales,
  Stethoscope,
} from '@phosphor-icons/react';

// Componentes de ícones modernos
const ChevronIcon = ({ open }) =>
  open ? (
    <CaretDown
      size={16}
      className="ml-auto transition-transform duration-200"
    />
  ) : (
    <CaretRight
      size={16}
      className="ml-auto transition-transform duration-200"
    />
  );

const solicitacoesCrosby = [
  {
    name: 'Solicitações Crosby',
    href: '/solicitacoes-crosby',
    icon: ClipboardText,
    color: 'text-orange-600',
  },
  {
    name: 'Formulário de Solicitações',
    href: '/formulario-solicitacoes',
    icon: FileText,
    color: 'text-blue-600',
  },
  {
    name: 'Minhas Solicitações',
    href: '/minhas-solicitacoes',
    icon: ClipboardText,
    color: 'text-indigo-600',
  },
  {
    name: 'Compras & Manutenção',
    href: '/solicitacoes-crosby/compras-manutencao',
    icon: ShoppingCart,
    color: 'text-blue-600',
  },
  {
    name: 'Devoluções de Mercadoria',
    href: '/devolucoes-mercadoria',
    icon: ArrowUUpLeft,
    color: 'text-rose-600',
  },
  {
    name: 'Transferências de Mercadoria',
    href: '/transferencias-mercadoria',
    icon: ArrowsLeftRight,
    color: 'text-sky-600',
  },
  {
    name: 'Chamados Dryland',
    href: '/tecnologia/chamados-dryland',
    icon: Ticket,
    color: 'text-orange-600',
  },
];

const rh = [
  {
    name: 'Vagas & Banco de Talentos',
    href: '/rh/vagas',
    icon: Briefcase,
    color: 'text-blue-600',
  },
  {
    name: 'Admissão — Documentos',
    href: '/rh/documentos',
    icon: IdentificationBadge,
    color: 'text-blue-600',
  },
];

const financeiro = [
  {
    name: 'Contas a Pagar',
    href: '#',
    icon: Money,
    color: 'text-red-600',
    roles: ['owner', 'admin', 'manager', 'user'],
    children: [
      {
        name: 'Consulta',
        href: '/contas-a-pagar',
        icon: Calendar,
        color: 'text-red-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Dashboard',
        href: '/dash-contas-a-pagar',
        icon: ChartBar,
        color: 'text-red-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Empréstimos',
        href: '/emprestimos',
        icon: Bank,
        color: 'text-red-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Controle de Filiais',
        href: '/despesa-filial',
        icon: Buildings,
        color: 'text-red-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Despesas Fixas',
        href: '/despesas-fixas',
        icon: Receipt,
        color: 'text-red-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Despesas de Indústria',
        href: '/despesas-industria',
        icon: Receipt,
        color: 'text-red-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Renegociações',
        href: '/renegociacoes',
        icon: Handshake,
        color: 'text-red-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'CTO',
        href: '/cto',
        icon: Storefront,
        color: 'text-red-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Liberação de Pagamento',
        href: '/liberacao-pagamento',
        icon: CheckCircle,
        color: 'text-red-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Pagamentos Fábricas',
        href: '/pagamentos-fabricas',
        icon: Package,
        color: 'text-red-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'WhatsApp Contas a Pagar',
        href: '/financeiro/whatsapp-contas-pagar',
        icon: WhatsappLogo,
        color: 'text-emerald-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
    ],
  },
  {
    name: 'Conciliação',
    href: '#',
    icon: Bank,
    color: 'text-blue-600',
    roles: ['owner', 'admin', 'manager', 'user'],
    children: [
      {
        name: 'Conciliação',
        href: '/conciliacao',
        icon: CheckCircle,
        color: 'text-blue-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Pró-labore',
        href: '/pro-labore',
        icon: Bank,
        color: 'text-blue-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Conciliação Stone',
        href: '/conciliacao-stone',
        icon: CreditCard,
        color: 'text-blue-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Extrato Bancário',
        href: '/fluxo-caixa-ext',
        icon: Wallet,
        color: 'text-blue-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'New Extrato Bancário',
        href: '/new-extrato-bancario',
        icon: Wallet,
        color: 'text-blue-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
    ],
  },
  {
    // Dr Ygor Dantas (clínica parceira): extratos separados dos do grupo
    name: 'Dr Ygor',
    href: '#',
    icon: Stethoscope,
    color: 'text-cyan-700',
    roles: ['owner', 'admin', 'manager', 'user'],
    children: [
      {
        name: 'Extratos Bancários',
        href: '/dr-ygor/extratos-bancarios',
        icon: Wallet,
        color: 'text-cyan-700',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
    ],
  },
  {
    name: 'Fiscal',
    href: '#',
    icon: FileText,
    color: 'text-amber-600',
    roles: ['owner', 'admin', 'manager', 'user'],
    children: [
      {
        name: 'Manifestação do Destinatário',
        href: '#',
        icon: ClipboardText,
        color: 'text-amber-600',
        roles: ['owner', 'admin', 'manager', 'user'],
        children: [
          {
            name: 'Painel',
            href: '/fiscal/escrituracao-por-empresa',
            icon: ChartBar,
            color: 'text-amber-600',
            roles: ['owner', 'admin', 'manager', 'user'],
          },
          {
            name: 'Pendentes',
            href: '/manifestacao-destinatario',
            icon: ClipboardText,
            color: 'text-amber-600',
            roles: ['owner', 'admin', 'manager', 'user'],
          },
        ],
      },
      {
        name: 'Impostos',
        href: '/fiscal/impostos',
        icon: Scales,
        color: 'text-amber-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
    ],
  },
  {
    name: 'Contas a Receber',
    href: '#',
    icon: Receipt,
    color: 'text-green-600',
    roles: ['owner', 'admin', 'manager', 'user'],
    children: [
      {
        name: 'Consulta',
        href: '/contas-a-receber',
        icon: Calendar,
        color: 'text-green-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Créditos Clientes',
        href: '/creditos-clientes',
        icon: Wallet,
        color: 'text-emerald-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Dashboard',
        href: '/dash-contas-a-receber',
        icon: ChartBar,
        color: 'text-green-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Fluxo de Caixa',
        href: '/fluxo-caixa',
        icon: Wallet,
        color: 'text-green-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Dashboard Inadimplência',
        href: '/dash-inadimplencia',
        icon: ChartBar,
        color: 'text-red-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Previsão de Recebimento',
        href: '/previsao-recebimento',
        icon: CalendarCheck,
        color: 'text-emerald-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Metas Inadimplência',
        href: '/metas-inadimplencia',
        icon: Target,
        color: 'text-red-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Fluxo de Saldos',
        href: '/fluxo-saldos',
        icon: Money,
        color: 'text-emerald-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Esteira de Protesto',
        href: '/esteira-protesto',
        icon: Gavel,
        color: 'text-red-700',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Call Center',
        href: '/call-center',
        icon: Headset,
        color: 'text-blue-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Batida de Carteira',
        href: '/batida-carteira',
        icon: Wallet,
        color: 'text-emerald-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Receita Financeira',
        href: '/receita-financeira',
        icon: Coins,
        color: 'text-green-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Solicitação de Baixa',
        href: '/solicitacao-baixa',
        icon: Receipt,
        color: 'text-indigo-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Remessa Boletos',
        href: '#',
        icon: Barcode,
        color: 'text-green-600',
        children: [
          {
            name: 'Envio de Remessa',
            href: '/remessa-boletos',
            icon: Barcode,
            color: 'text-green-600',
          },
          {
            name: 'Retorno Boleto',
            href: '/retorno-boleto',
            icon: Receipt,
            color: 'text-green-600',
          },
        ],
      },
      {
        name: 'Inadimplência',
        href: '#',
        icon: Coins,
        color: 'text-red-600',
        children: [
          {
            name: 'Inadimplência Franquias',
            href: '/inadimplentes-franquias',
            icon: Handshake,
            color: 'text-amber-600',
          },
          {
            name: 'Inadimplência MTM',
            href: '/inadimplentes-multimarcas',
            icon: Tag,
            color: 'text-indigo-600',
          },
          {
            name: 'Inadimplência BlueCred',
            href: '/inadimplencia-bluecred',
            icon: CreditCard,
            color: 'text-blue-600',
          },
          {
            name: 'Inadimplência Revenda',
            href: '/inadimplentes-revenda',
            icon: Package,
            color: 'text-orange-600',
          },
        ],
      },
    ],
  },
  {
    name: 'DRE',
    href: '#',
    icon: ChartBar,
    color: 'text-purple-600',
    roles: ['owner', 'admin', 'manager', 'user'],
    children: [
      {
        name: 'DRE Gerencial',
        href: '/dre',
        icon: ChartBar,
        color: 'text-purple-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Visão Geral',
        href: '/despesas-gerais/visao-geral',
        icon: ChartPieSlice,
        color: 'text-purple-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'DRE Analítica',
        href: '/despesas-gerais/dre-analitica',
        icon: FileText,
        color: 'text-purple-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Análise Horizontal',
        href: '/despesas-gerais/analise-horizontal',
        icon: TrendUp,
        color: 'text-purple-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Análise Vertical',
        href: '/despesas-gerais/analise-vertical',
        icon: ChartBar,
        color: 'text-purple-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Correções DRE',
        href: '/despesas-gerais/correcoes',
        icon: ClipboardText,
        color: 'text-amber-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Corte de Custo',
        href: '/despesas-gerais/corte',
        icon: Target,
        color: 'text-red-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Auditoria',
        href: '/despesas-gerais/auditoria',
        icon: Scales,
        color: 'text-emerald-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
    ],
  },
  {
    name: 'Forecast',
    href: '/forecast',
    icon: ChartLineUp,
    color: 'text-fuchsia-600',
    roles: ['owner', 'admin', 'manager', 'user'],
  },
  {
    name: 'Corte de custo',
    href: '/forecast-corte',
    icon: Knife,
    color: 'text-red-600',
    roles: ['owner', 'admin', 'manager', 'user'],
  },
];

const painelVendasItems = [
  {
    name: 'New Forecast',
    href: '/new-forecast',
    icon: ChartBar,
    color: 'text-fuchsia-600',
  },
  {
    name: 'Mix de Canais',
    href: '/mix-canais',
    icon: ChartPieSlice,
    color: 'text-violet-600',
  },
  {
    name: 'Painel Competição',
    href: '/crm/competicao',
    icon: Trophy,
    color: 'text-amber-500',
  },
];

const varejo = [
  {
    name: 'PDV Crosby',
    href: '/tecnologia/pdv-crosby',
    icon: Storefront,
    color: 'text-emerald-600',
  },
  {
    name: 'Vendas PDV',
    href: '/varejo/vendas-pdv',
    icon: Receipt,
    color: 'text-teal-600',
  },
  {
    name: 'Forecast Varejo',
    href: '/forecast-canal/varejo',
    icon: Trophy,
    color: 'text-emerald-600',
  },
  {
    name: 'CRM de Vendas',
    href: '/crm-vendas?canal=varejo',
    icon: ShoppingCart,
    color: 'text-blue-600',
  },
  {
    name: 'Reunião CRM',
    href: '/crm-vendas?canal=varejo&view=reuniao',
    icon: Megaphone,
    color: 'text-indigo-600',
  },
  {
    name: 'Etiquetas de Preço',
    href: '/tecnologia/etiquetas-preco',
    icon: Tag,
    color: 'text-fuchsia-600',
  },
  {
    name: 'Dashboard Varejo',
    href: '/dashboard-varejo',
    icon: ChartLineUp,
    color: 'text-indigo-600',
  },
  {
    name: 'Metas Varejo',
    href: '/metas-varejo',
    icon: Target,
    color: 'text-orange-600',
  },
  {
    name: 'Portal de Títulos Varejo',
    href: '/titulos-clientes-varejo',
    icon: Receipt,
    color: 'text-blue-600',
  },
  {
    name: 'Voucher Varejo',
    href: '/voucher-varejo',
    icon: Ticket,
    color: 'text-purple-600',
  },
  {
    name: 'Promoções',
    href: '/promocoes',
    icon: Ticket,
    color: 'text-pink-600',
  },
  {
    name: 'Preço Promocional (Excel)',
    href: '/promocoes/valores',
    icon: Tag,
    color: 'text-rose-600',
  },
  {
    name: 'CREDEV VAREJO',
    href: '/credev-varejo',
    icon: Buildings,
    color: 'text-green-600',
  },
  {
    name: 'Top Clientes',
    href: '/top-clientes',
    icon: Trophy,
    color: 'text-amber-600',
  },
  {
    name: 'Relacionamento',
    href: '#',
    icon: Users,
    color: 'text-pink-600',
    children: [
      {
        name: 'Aniversariantes',
        href: '/aniversariantes-varejo',
        icon: Cake,
        color: 'text-pink-600',
      },
      {
        name: 'Pós-Vendas',
        href: '/pos-vendas-varejo',
        icon: Headset,
        color: 'text-amber-600',
      },
      {
        name: 'Clientes com Cashback',
        href: '/clientes-cashback-varejo',
        icon: Coins,
        color: 'text-amber-500',
      },
      {
        name: 'Clientes Inativos',
        href: '/clientes-inativos-varejo',
        icon: ArrowCounterClockwise,
        color: 'text-rose-600',
      },
    ],
  },
  {
    name: 'BlueCred',
    href: '#',
    icon: CreditCard,
    color: 'text-blue-600',
    children: [
      {
        name: 'Dashboard',
        href: '/dashboard-bluecred',
        icon: ChartBar,
        color: 'text-blue-600',
      },
      {
        name: 'Cobrança',
        href: '/cobranca-bluecard',
        icon: Barcode,
        color: 'text-rose-600',
      },
      {
        name: 'Inadimplência',
        href: '/inadimplencia-bluecred',
        icon: Receipt,
        color: 'text-red-600',
      },
      {
        name: 'Documentos Bluecred',
        href: '/documento-bluecred',
        icon: FileText,
        color: 'text-blue-600',
      },
      {
        name: 'Clientes Bluecred',
        href: '/clientes-bluecred',
        icon: ClipboardText,
        color: 'text-blue-700',
      },
      {
        name: 'Antecipação',
        href: '/antecipacao-bluecred',
        icon: Barcode,
        color: 'text-blue-500',
      },
    ],
  },
];

// ── MARKETING ──
// Marketing > BlueCard
//   - LP pública (form de cadastro de leads): /lp/bluecard
//   - Leads (gerenciamento): /bluecard/leads
const marketing = [
  {
    name: 'BlueCard',
    href: '#',
    icon: CreditCard,
    color: 'text-sky-600',
    roles: ['owner', 'admin', 'manager', 'user'],
    children: [
      {
        name: 'Leads',
        href: '/bluecard/leads',
        icon: ClipboardText,
        color: 'text-sky-700',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
      {
        name: 'Página Pública',
        href: '/lp/bluecard',
        icon: Megaphone,
        color: 'text-pink-600',
        roles: ['owner', 'admin', 'manager', 'user'],
      },
    ],
  },
  {
    name: 'Crosby Bot',
    href: '/crosby-bot',
    icon: Megaphone,
    color: 'text-indigo-600',
    roles: ['owner', 'admin', 'manager', 'user'],
  },
];

const multimarcas = [
  {
    name: 'Forecast Multimarcas',
    href: '/forecast-canal/multimarcas',
    icon: Trophy,
    color: 'text-indigo-600',
  },
  {
    name: 'CRM de Vendas',
    href: '/crm-vendas?canal=multimarcas',
    icon: Storefront,
    color: 'text-emerald-600',
  },
  {
    name: 'Inadimplentes Multimarcas',
    href: '/inadimplentes-multimarcas',
    icon: ChartBar,
    color: 'text-purple-600',
  },
  {
    name: 'Minhas Solicit. Baixa',
    href: '/minhas-solicitacoes-baixa',
    icon: ClipboardText,
    color: 'text-indigo-600',
  },
  {
    name: 'Portal de Títulos MTM',
    href: '/titulos-clientes',
    icon: Receipt,
    color: 'text-blue-600',
  },
  {
    name: 'Clientes MTM',
    href: '/clientes-mtm',
    icon: Users,
    color: 'text-purple-600',
  },
  {
    name: 'Análise de Crédito',
    href: '/analise-credito-mtm',
    icon: ChartLineUp,
    color: 'text-emerald-600',
  },
];

const revenda = [
  {
    name: 'Forecast Revenda',
    href: '/forecast-canal/revenda',
    icon: Trophy,
    color: 'text-cyan-600',
  },
  {
    name: 'CRM de Vendas',
    href: '/crm-vendas?canal=revenda',
    icon: Package,
    color: 'text-orange-600',
  },
  {
    name: 'Inadimplentes Revenda',
    href: '/inadimplentes-revenda',
    icon: ChartBar,
    color: 'text-purple-600',
  },
];

const franquias = [
  {
    name: 'Forecast Franquias',
    href: '/forecast-canal/franquias',
    icon: Trophy,
    color: 'text-amber-600',
  },
  {
    name: 'Compras Franquias',
    href: '/ranking-compras-franquias',
    icon: ShoppingCart,
    color: 'text-orange-600',
  },
  {
    name: 'Inadimplentes Franquias',
    href: '/inadimplentes-franquias',
    icon: ChartBar,
    color: 'text-purple-600',
  },
  {
    name: 'Minhas Solicit. Baixa',
    href: '/minhas-solicitacoes-baixa',
    icon: ClipboardText,
    color: 'text-indigo-600',
  },
  {
    name: 'Expedição Franquias',
    href: '/estoque/expedicao-showroom',
    icon: Truck,
    color: 'text-blue-700',
  },
];

const confianca = [
  {
    name: 'Fatura',
    href: '/faturas-clientes-antecipacao',
    icon: Receipt,
    color: 'text-amber-600',
  },
  {
    name: 'Notas Fiscais',
    href: '/nf-clientes-antecipacao',
    icon: Article,
    color: 'text-amber-600',
  },
  {
    name: 'Comprovantes',
    href: '/comprovantes-antecipacao',
    icon: CheckCircle,
    color: 'text-amber-600',
  },
  {
    name: 'Clientes',
    href: '/clientes-antecipacao',
    icon: Users,
    color: 'text-amber-600',
  },
  {
    name: 'Licitação de Títulos',
    href: '/licitacao-titulos',
    icon: Wallet,
    color: 'text-amber-600',
  },
  {
    name: 'Solicitações de Remessa',
    href: '/solicitacoes-remessa',
    icon: Wallet,
    color: 'text-amber-600',
  },
  {
    name: 'Minhas Remessas',
    href: '/minhas-remessas',
    icon: Wallet,
    color: 'text-amber-600',
  },
];

const clientesItems = [
  {
    name: 'Cadastrar Cliente',
    href: '/cadastrar-cliente',
    icon: IdentificationCard,
    color: 'text-teal-600',
  },
  {
    name: 'Consulta Cliente',
    href: '/consulta-cliente',
    icon: IdentificationCard,
    color: 'text-blue-600',
  },
  {
    name: 'Clientes TOTVS',
    href: '/clientes-totvs',
    icon: Users,
    color: 'text-indigo-600',
  },
  {
    name: 'Top Clientes',
    href: '/top-clientes',
    icon: Trophy,
    color: 'text-amber-600',
  },
];

const tecnologiaItems = [
  {
    name: 'Painel de Vendas',
    href: '/painel-vendas',
    icon: ShoppingCart,
    color: 'text-blue-600',
  },
  {
    name: 'Controle de Chip',
    href: '/tecnologia/controle-chip',
    icon: DeviceMobile,
    color: 'text-cyan-600',
  },
  {
    name: 'Inventário de Patrimônio',
    href: '/tecnologia/inventario-patrimonio',
    icon: Package,
    color: 'text-indigo-600',
  },
  {
    name: 'Orçamento RFID',
    href: '/tecnologia/orcamento-rfid',
    icon: Tag,
    color: 'text-purple-600',
  },
  {
    name: 'Devolução RFID',
    href: '/tecnologia/devolucao-rfid',
    icon: ArrowUUpLeft,
    color: 'text-rose-600',
  },
  {
    name: 'PDV Crosby',
    href: '/tecnologia/pdv-crosby',
    icon: Storefront,
    color: 'text-emerald-600',
  },
  {
    name: 'PDV — Aparelhos',
    href: '/tecnologia/pdv-perifericos',
    icon: Gear,
    color: 'text-slate-600',
  },
  {
    // APK do app Balanço RFID: sempre a última versão publicada por
    // `npm run release` no balanco-rfid-app (bucket pdv-updates/balanco-rfid)
    name: 'Baixar Balanço RFID (Android)',
    href: 'https://dorztqiunewggydvkjnf.supabase.co/storage/v1/object/public/pdv-updates/balanco-rfid/Balanco-RFID.apk',
    external: true,
    permissao: '/balanco-rfid/arquivos',
    icon: DeviceMobile,
    color: 'text-indigo-600',
  },
  {
    name: 'Etiquetas de Preço',
    href: '/tecnologia/etiquetas-preco',
    icon: Tag,
    color: 'text-fuchsia-600',
  },
  {
    name: 'Cotação de Compras',
    href: '/tecnologia/cotacao-compras',
    icon: ShoppingCart,
    color: 'text-amber-600',
  },
  {
    name: 'Monitoramento TOTVS',
    href: '/tecnologia/monitoramento-totvs',
    icon: ChartLineUp,
    color: 'text-emerald-600',
  },
  {
    name: 'Clientes por Filial',
    href: '/tecnologia/clientes-por-empresa',
    icon: Buildings,
    color: 'text-blue-600',
  },
  {
    name: 'Criar Vouchers',
    href: '/tecnologia/criar-vouchers',
    icon: Ticket,
    color: 'text-purple-600',
  },
  {
    // instalador do PDV Crosby (app de desktop): sempre a última versão
    // publicada por `npm run release` no pdv-electron (bucket pdv-updates)
    name: 'Baixar PDV Crosby (app)',
    href: 'https://dorztqiunewggydvkjnf.supabase.co/storage/v1/object/public/pdv-updates/PDV-Crosby-Setup.exe',
    external: true,
    permissao: '/tecnologia/pdv-crosby',
    ocultarNoApp: true,
    icon: Package,
    color: 'text-emerald-600',
  },
];

const adminItems = [
  {
    name: 'Painel Admin',
    href: '/painel-admin',
    icon: UserGear,
    color: 'text-red-600',
  },
  {
    name: 'Gerenciador de Acessos',
    href: '/gerenciador-acessos',
    icon: Shield,
    color: 'text-purple-600',
  },
  {
    name: 'Gerenciador de Avisos',
    href: '/gerenciador-avisos',
    icon: Megaphone,
    color: 'text-orange-600',
  },
  {
    name: 'API Claude',
    href: '/api-claude',
    icon: Article,
    color: 'text-indigo-600',
  },
  {
    name: 'Crosby Manage',
    href: '/crosby-manage',
    icon: WhatsappLogo,
    color: 'text-emerald-600',
  },
  {
    name: 'Fiscal PDV',
    href: '/admin/fiscal-pdv',
    icon: Barcode,
    color: 'text-blue-600',
  },
  {
    name: 'Integração ERP',
    href: '/admin/integracao-erp',
    icon: Plugs,
    color: 'text-teal-600',
  },
  {
    name: 'Conferência ERP',
    href: '/admin/conferencia-erp',
    icon: ArrowsLeftRight,
    color: 'text-cyan-600',
  },
];

const minhaFranquiaItem = {
  name: 'Minha Franquia',
  href: '#',
  icon: Folder,
  color: 'text-amber-600',
  children: [
    {
      name: 'Portal de Títulos',
      href: '/contas-pagar-franquias',
      icon: Receipt,
      color: 'text-red-600',
    },
    {
      name: 'Vouchers',
      href: '/voucher-usage',
      icon: Ticket,
      color: 'text-purple-600',
    },
    {
      name: 'Notas Fiscais',
      href: '/notas-fiscais',
      icon: Article,
      color: 'text-blue-600',
    },
    {
      name: 'Consulta NFs',
      href: '/consulta-nfs',
      icon: Article,
      color: 'text-indigo-600',
    },
    {
      name: 'Aniversariantes',
      href: '/aniversariantes-franquia',
      icon: Cake,
      color: 'text-pink-600',
    },
    {
      name: 'Pós-Vendas',
      href: '/pos-vendas-franquia',
      icon: Headset,
      color: 'text-amber-600',
    },
    {
      name: 'Clientes com Cashback',
      href: '/clientes-cashback-franquia',
      icon: Coins,
      color: 'text-amber-500',
    },
    {
      name: 'Clientes Inativos',
      href: '/clientes-inativos-franquia',
      icon: ArrowCounterClockwise,
      color: 'text-rose-600',
    },
  ],
};

// HEADCOACH: dados do próprio HeadCoach, sem o TOTVS (etapa a etapa da saída do TOTVS).
// Ordem pedida pelo Yago em 13/11/2026: Caixa, Transações, Financeiro, Expedição, Varejo.
// Expedição e Varejo repetem aqui os links das seções de mesmo nome.
const headcoach = [
  {
    name: 'Caixa',
    href: '#',
    icon: CashRegister,
    color: 'text-indigo-600',
    children: [
      { name: 'Abertura', href: '/headcoach/caixa/abertura', icon: LockOpen, color: 'text-indigo-600' },
      { name: 'Contagem', href: '/headcoach/caixa/contagem', icon: Coins, color: 'text-indigo-600' },
      { name: 'Fechamento e encerramento', href: '/headcoach/caixa/fechamento', icon: LockKey, color: 'text-indigo-600' },
      // consulta dos caixas de outros dias: abertura, saldos, contagem e fechamento (Yago, 01/12/2026)
      { name: 'Histórico', href: '/headcoach/caixa/historico', icon: ListMagnifyingGlass, color: 'text-indigo-600' },
    ],
  },
  {
    name: 'Transações',
    href: '/headcoach/transacoes',
    icon: ListMagnifyingGlass,
    color: 'text-indigo-600',
  },
  {
    // consulta do cadastro de clientes: código, nome, fantasia, CPF/CNPJ + ficha completa (Yago, 27/11/2026)
    name: 'Clientes',
    href: '/headcoach/clientes',
    icon: AddressBook,
    color: 'text-indigo-600',
  },
  {
    name: 'Financeiro',
    href: '#',
    icon: Money,
    color: 'text-indigo-600',
    children: [
      // Contas a Receber num grupo só (Yago, 02/12/2026): consulta, saldo do cliente, liberação de desconto e limite de clientes
      {
        name: 'Contas a Receber',
        href: '#',
        icon: HandCoins,
        color: 'text-indigo-600',
        children: [
          { name: 'Consulta', href: '/headcoach/contas-receber', icon: HandCoins, color: 'text-indigo-600' },
          { name: 'Saldo Cliente', href: '/headcoach/saldos-clientes', icon: Wallet, color: 'text-indigo-600' },
          { name: 'Liberação de Desconto', href: '/headcoach/liberacao-desconto', icon: Percent, color: 'text-indigo-600' },
          { name: 'Limite de Clientes', href: '/headcoach/limite-clientes', icon: LockKey, color: 'text-indigo-600' },
        ],
      },
      // Contas a Pagar do HeadCoach num grupo só (Yago, 26/11/2026): liberação, consulta e as contas fixas das lojas
      {
        name: 'Contas a Pagar',
        href: '#',
        icon: Receipt,
        color: 'text-indigo-600',
        children: [
          { name: 'Liberação', href: '/headcoach/liberacao-pagamento', icon: CurrencyDollar, color: 'text-indigo-600' },
          { name: 'Consulta', href: '/headcoach/contas-pagar', icon: Receipt, color: 'text-indigo-600' },
          { name: 'Contas Fixas das Lojas', href: '/headcoach/contas-fixas-lojas', icon: Storefront, color: 'text-indigo-600' },
        ],
      },
      { name: 'Cancelamento de Transação', href: '/headcoach/cancelamento-transacao', icon: Prohibit, color: 'text-rose-600' },
      // Fiscal (Yago, 01/12/2026): todas as notas do HeadCoach por loja, XML em .zip e autorizar a nota que deu erro
      {
        name: 'Fiscal',
        href: '#',
        icon: FileText,
        color: 'text-indigo-600',
        children: [{ name: 'Registro Fiscal', href: '/headcoach/registro-fiscal', icon: FileText, color: 'text-indigo-600' }],
      },
    ],
  },
  {
    name: 'Expedição',
    href: '#',
    icon: Truck,
    color: 'text-indigo-600',
    children: [
      { name: 'Pedido de Venda', href: '/expedicao/pedidos-venda', icon: ShoppingBag, color: 'text-sky-600' },
      { name: 'Faturamento', href: '/expedicao/faturamento', icon: Receipt, color: 'text-emerald-600' },
      { name: 'Transferências', href: '/transferencias-mercadoria', icon: ArrowsLeftRight, color: 'text-sky-600' },
      { name: 'Orçamento RFID', href: '/tecnologia/orcamento-rfid', icon: Tag, color: 'text-purple-600' },
      {
        name: 'Expedição Brejinho',
        href: '#',
        icon: Storefront,
        color: 'text-amber-600',
        children: [
          { name: 'Pedidos', href: '/expedicao/brejinho/pedidos', icon: ShoppingBag, color: 'text-amber-600' },
          { name: 'Faturamento', href: '/expedicao/brejinho/faturamento', icon: Receipt, color: 'text-amber-600' },
        ],
      },
    ],
  },
  {
    name: 'Varejo',
    href: '#',
    icon: Storefront,
    color: 'text-indigo-600',
    children: [
      { name: 'PDV Crosby', href: '/tecnologia/pdv-crosby', icon: Storefront, color: 'text-emerald-600' },
    ],
  },
  {
    // cada pessoa só vê as lojas dela (vendedor: a própria; owner/admin: todas)
    name: 'Estoque',
    href: '#',
    icon: Package,
    color: 'text-indigo-600',
    children: [
      // a loja manda mercadoria para outra loja ativa (leitor RFID, nota pela loja de origem)
      { name: 'Transferência entre Lojas', href: '/varejo/transferencia-lojas', icon: ArrowsLeftRight, color: 'text-sky-600' },
      { name: 'Recebimento de Transferência', href: '/varejo/recebimento-mercadoria', icon: Truck, color: 'text-emerald-600' },
      { name: 'Balanço RFID', href: '/balanco-rfid/arquivos', icon: Broadcast, color: 'text-indigo-600' },
      { name: 'Estoque', href: '/headcoach/estoque', icon: Package, color: 'text-indigo-600' },
      // estoque oficial do Dryland (porta estq_gw do Estoquista) — só consulta
      { name: 'Estoque Dryland', href: '/headcoach/estoque-dryland', icon: Package, color: 'text-violet-600' },
    ],
  },
  {
    // documentação da API de consulta (/api/headcoach) que o Dryland usa — lida do openapi.json da própria API
    name: 'API HeadCoach',
    href: '/headcoach/api',
    icon: BracketsCurly,
    color: 'text-indigo-600',
  },
];

const recuperacaoCredito = [
  {
    name: 'Recuperação de Crédito',
    href: '/recuperacao-credito',
    icon: Handshake,
    color: 'text-red-600',
  },
];

const expedicao = [
  {
    name: 'Pedido de Venda',
    href: '/expedicao/pedidos-venda',
    icon: ShoppingBag,
    color: 'text-sky-600',
  },
  {
    name: 'Faturamento',
    href: '/expedicao/faturamento',
    icon: Receipt,
    color: 'text-emerald-600',
  },
  // pedidos de transferência entre lojas do Dryland viram solicitações nesta tela
  {
    name: 'Transferências',
    href: '/transferencias-mercadoria',
    icon: ArrowsLeftRight,
    color: 'text-sky-600',
  },
  // orçamento montado pelo portal RFID, com o TXT das peças (Yago, 25/11/2026)
  {
    name: 'Orçamento RFID',
    href: '/tecnologia/orcamento-rfid',
    icon: Tag,
    color: 'text-purple-600',
  },
  {
    name: 'Expedição Brejinho',
    href: '#',
    icon: Storefront,
    color: 'text-amber-600',
    children: [
      {
        name: 'Pedidos',
        href: '/expedicao/brejinho/pedidos',
        icon: ShoppingBag,
        color: 'text-amber-600',
      },
      {
        name: 'Faturamento',
        href: '/expedicao/brejinho/faturamento',
        icon: Receipt,
        color: 'text-amber-600',
      },
    ],
  },
  {
    name: 'Inadimplência Multimarcas',
    href: '/inadimplentes-multimarcas',
    icon: Buildings,
    color: 'text-purple-600',
  },
  {
    name: 'Inadimplência Franquias',
    href: '/inadimplentes-franquias',
    icon: Users,
    color: 'text-amber-600',
  },
  {
    name: 'Duplicata de Vendas',
    href: '/duplicata-vendas',
    icon: Receipt,
    color: 'text-blue-600',
  },
];

// Comercial = páginas do antigo "Painel de Vendas" + os canais como subgrupos
const comercialItems = [
  ...painelVendasItems,
  {
    name: 'Showroom',
    href: '/showroom',
    icon: Storefront,
    color: 'text-emerald-600',
  },
  {
    name: 'Varejo',
    href: '#',
    icon: Storefront,
    color: 'text-green-600',
    children: varejo,
  },
  {
    name: 'Multimarcas',
    href: '#',
    icon: Buildings,
    color: 'text-purple-600',
    children: multimarcas,
  },
  {
    name: 'Franquias',
    href: '#',
    icon: Users,
    color: 'text-amber-600',
    children: franquias,
  },
  {
    name: 'Revenda',
    href: '#',
    icon: TrendUp,
    color: 'text-blue-600',
    children: revenda,
  },
];

const getRoleLabel = (role) => {
  const roleConfig = {
    admin: 'Administrador',
    manager: 'Gerente',
    user: 'Financeiro',
    guest: 'Padrão',
    owner: 'Proprietário',
    vendedor: 'Vendedor',
  };
  return roleConfig[role] || role;
};

// ======================== COMPONENTES EXTRAÍDOS ========================

// Folha: visível se tem acesso. Grupo: visível se QUALQUER descendente for.
// `permissao`: página cuja permissão vale para o item (links externos não têm
// página própria). `ocultarNoApp`: some dentro do PDV Crosby de desktop.
const itemVisivel = (item, hasAccessToPage) =>
  Array.isArray(item.children)
    ? item.children.some((child) => itemVisivel(child, hasAccessToPage))
    : !(item.ocultarNoApp && typeof window !== 'undefined' && window.pdv) &&
      hasAccessToPage(item.permissao || item.href);

const MenuItem = memo(
  ({ item, isActive, level = 0, hasAccessToPage, pathname, onNavigate }) => {
    const [open, setOpen] = useState(false);
    const IconComponent = item.icon;
    const paddingLeft = level === 0 ? 'pl-3' : 'pl-6';

    if (!itemVisivel(item, hasAccessToPage)) return null;

    if (item.children && Array.isArray(item.children)) {
      return (
        <div className={`${paddingLeft}`}>
          <button
            onClick={() => setOpen((prev) => !prev)}
            className={`
            w-full flex items-center gap-2 pr-3 py-2 
            text-xs font-semibold rounded-lg transition-all duration-200 font-barlow
            ${
              open
                ? 'bg-gray-100 text-gray-900'
                : 'text-gray-700 hover:bg-gray-200 hover:text-gray-900'
            }
          `}
          >
            <IconComponent size={14} className="text-gray-500" />
            <span>{item.name}</span>
            <ChevronIcon open={open} />
          </button>
          {open && (
            <div className="mt-1 space-y-1">
              {item.children.map((child) => (
                <MenuItem
                  key={`${item.name}-${child.name}`}
                  item={child}
                  isActive={pathname === child.href}
                  level={level + 1}
                  hasAccessToPage={hasAccessToPage}
                  pathname={pathname}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          )}
        </div>
      );
    }

    return (
      <button
        onClick={() => onNavigate(item.href, item.external)}
        className={`
        w-full flex items-center gap-2 ${paddingLeft} pr-3 py-2 
        text-xs font-medium rounded-lg transition-all duration-200 font-barlow
        ${
          isActive
            ? 'bg-gradient-to-r from-blue-50 to-blue-100 text-blue-700 border-r-2 border-blue-600'
            : 'text-gray-700 hover:bg-gray-200 hover:text-gray-900'
        }
      `}
      >
        {IconComponent && (
          <IconComponent
            size={14}
            weight={isActive ? 'fill' : 'regular'}
            className="text-gray-500"
          />
        )}
        <span className={`${isActive ? 'font-semibold' : ''}`}>
          {item.name}
        </span>
        {item.external && (
          <svg
            className="ml-auto w-4 h-4 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
            />
          </svg>
        )}
      </button>
    );
  },
);
MenuItem.displayName = 'MenuItem';

const MenuSection = memo(
  ({
    title,
    items,
    isOpen,
    onToggle,
    icon: SectionIcon,
    color = 'text-gray-600',
    hasAccessToPage,
    pathname,
    onNavigate,
  }) => {
    const hasVisibleItems = items.some((item) =>
      itemVisivel(item, hasAccessToPage),
    );

    if (!hasVisibleItems) return null;

    return (
      <div className="mb-2">
        <button
          onClick={onToggle}
          className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg transition-all duration-200 hover:bg-gray-200 group font-barlow"
        >
          <SectionIcon size={14} className="text-gray-500" />
          <span className="flex-1 text-left text-gray-800">{title}</span>
          <ChevronIcon open={isOpen} />
        </button>

        {isOpen && (
          <div className="mt-2 space-y-1 animate-in slide-in-from-top-2 duration-200">
            {items.map((item) => (
              <MenuItem
                key={item.name}
                item={item}
                isActive={pathname === item.href}
                level={1}
                hasAccessToPage={hasAccessToPage}
                pathname={pathname}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        )}
      </div>
    );
  },
);
MenuSection.displayName = 'MenuSection';

// ======================== SIDEBAR PRINCIPAL ========================

const Sidebar = ({ isOpen, onClose, onToggle }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user } = useAuth();
  const [openSection, setOpenSection] = useState(null);
  const tabCtx = useTabContext();

  const handleSectionToggle = useCallback((section) => {
    setOpenSection((prev) => (prev === section ? null : section));
  }, []);

  const handleNavigation = useCallback(
    (href, external = false) => {
      onClose();
      if (external) {
        window.open(href, '_blank');
      } else if (tabCtx && tabCtx.isTabbedPath(href)) {
        tabCtx.openTab(href);
        navigate(tabCtx.destinoDaAba(href)); // aba já aberta volta como estava (ex.: o pedido em faturamento)
      } else {
        navigate(href);
      }
    },
    [onClose, navigate, tabCtx],
  );

  const hasAccessToPage = useCallback(
    (href) => {
      if (!user) return false;
      if (user.allowedPages === '*') return true;
      // Ignora a query string: a permissão é da página (ex.: /crm-vendas),
      // não muda por causa do ?canal=... usado pelas abas de canal.
      const path = String(href).split('?')[0];
      if (user.allowedPages && Array.isArray(user.allowedPages)) {
        return user.allowedPages.includes(path);
      }
      return false;
    },
    [user?.allowedPages],
  );

  if (!user) return null;

  const menuProps = { hasAccessToPage, pathname, onNavigate: handleNavigation };

  const sidebarContent = (
    <div className="w-60 h-full bg-white shadow-xl border-r border-gray-200 flex flex-col">
      {/* Header com logo e close button */}
      <div className="h-16 px-4 border-b border-gray-100 flex justify-between items-center bg-gradient-to-r from-blue-50 to-white">
        <div className="flex items-center gap-3">
          <img src="/crosbyazul.png" alt="Logo Crosby" className="h-8 w-auto" />
        </div>
        <button
          onClick={onClose}
          className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <X size={20} />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-2 py-4 space-y-3 overflow-y-auto overflow-x-hidden">
        {/* Home */}
        <MenuItem
          {...menuProps}
          item={{
            name: 'Home',
            href: '/home',
            icon: House,
            color: 'text-blue-600',
          }}
          isActive={pathname === '/home'}
        />

        {/* Seção HEADCOACH */}
        <MenuSection
          {...menuProps}
          title="HeadCoach"
          items={headcoach}
          isOpen={openSection === 'headcoach'}
          onToggle={() => handleSectionToggle('headcoach')}
          icon={Database}
          color="text-indigo-600"
        />

        {/* Seção Solicitaçõ Crosby */}
        <MenuSection
          {...menuProps}
          title="Solicitações Crosby"
          items={solicitacoesCrosby}
          isOpen={openSection === 'solicitacoesCrosby'}
          onToggle={() => handleSectionToggle('solicitacoesCrosby')}
          icon={ClipboardText}
          color="text-orange-600"
        />

        {/* Seção RH */}
        <MenuSection
          {...menuProps}
          title="RH"
          items={rh}
          isOpen={openSection === 'rh'}
          onToggle={() => handleSectionToggle('rh')}
          icon={Briefcase}
          color="text-blue-600"
        />

        {/* Seção Clientes */}
        <MenuSection
          {...menuProps}
          title="Clientes"
          items={clientesItems}
          isOpen={openSection === 'clientes'}
          onToggle={() => handleSectionToggle('clientes')}
          icon={IdentificationCard}
          color="text-blue-600"
        />

        {/* Seção Financeiro */}
        <MenuSection
          {...menuProps}
          title="Financeiro"
          items={financeiro}
          isOpen={openSection === 'financeiro'}
          onToggle={() => handleSectionToggle('financeiro')}
          icon={Money}
          color="text-emerald-600"
        />

        {/* Seção Comercial (Painel de Vendas + Varejo, Multimarcas, Franquias, Revenda) */}
        <MenuSection
          {...menuProps}
          title="Comercial"
          items={comercialItems}
          isOpen={openSection === 'comercial'}
          onToggle={() => handleSectionToggle('comercial')}
          icon={ShoppingCart}
          color="text-blue-600"
        />

        {/* Seção Marketing */}
        <MenuSection
          {...menuProps}
          title="Marketing"
          items={marketing}
          isOpen={openSection === 'marketing'}
          onToggle={() => handleSectionToggle('marketing')}
          icon={Megaphone}
          color="text-pink-600"
        />

        {/* Seção Recuperação de Crédito */}
        <MenuSection
          {...menuProps}
          title="Recuperação de Crédito"
          items={recuperacaoCredito}
          isOpen={openSection === 'recuperacaoCredito'}
          onToggle={() => handleSectionToggle('recuperacaoCredito')}
          icon={ChartBar}
          color="text-red-600"
        />

        {/* Seção Expedição */}
        <MenuSection
          {...menuProps}
          title="Expedição"
          items={expedicao}
          isOpen={openSection === 'expedicao'}
          onToggle={() => handleSectionToggle('expedicao')}
          icon={Truck}
          color="text-teal-600"
        />

        {/* Seção Antecipações */}
        <MenuSection
          {...menuProps}
          title="Antecipações"
          items={confianca}
          isOpen={openSection === 'confianca'}
          onToggle={() => handleSectionToggle('confianca')}
          icon={Bank}
          color="text-amber-600"
        />

        {/* Minha Franquia (pasta) */}
        <MenuItem {...menuProps} item={minhaFranquiaItem} isActive={false} />

        {/* Ranking Faturamento */}
        {hasAccessToPage('/ranking-faturamento') && (
          <div className="pt-4 border-t border-gray-100">
            <MenuItem
              {...menuProps}
              item={{
                name: 'Ranking Faturamento',
                href: '/ranking-faturamento',
                icon: Trophy,
                color: 'text-yellow-600',
              }}
              isActive={pathname === '/ranking-faturamento'}
            />
          </div>
        )}

        {/* Seção Tecnologia */}
        <div className="pt-6 border-t border-gray-200">
          <MenuSection
            {...menuProps}
            title="Tecnologia"
            items={tecnologiaItems}
            isOpen={openSection === 'tecnologia'}
            onToggle={() => handleSectionToggle('tecnologia')}
            icon={Cpu}
            color="text-cyan-600"
          />
        </div>

        {/* Seção Administrativa */}
        <div className="pt-6 border-t border-gray-200">
          <MenuSection
            {...menuProps}
            title="Administração"
            items={adminItems}
            isOpen={openSection === 'admin'}
            onToggle={() => handleSectionToggle('admin')}
            icon={Shield}
            color="text-red-600"
          />
        </div>
      </nav>

      {/* Footer com info do usuário */}
      <div className="p-4 border-t border-gray-100 bg-gray-50">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
            <UserGear size={16} className="text-blue-600" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-gray-900 truncate font-barlow">
              {user.email}
            </p>
            <p className="text-xs text-gray-500 font-barlow">
              {getRoleLabel(user.role)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div className="fixed inset-0 z-50 lg:hidden animate-in fade-in duration-500">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-all duration-500 ease-in-out"
            onClick={onClose}
          />
          <div className="fixed inset-y-0 left-0 z-50 transform transition-all duration-500 ease-in-out animate-in slide-in-from-left">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Desktop sidebar - sempre visível em lg+ */}
      <div
        className={`hidden lg:block lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 transform transition-all duration-500 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebarContent}
      </div>
    </>
  );
};

export default Sidebar;
