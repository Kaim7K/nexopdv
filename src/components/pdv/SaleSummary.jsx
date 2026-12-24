import React from 'react';
import { AlertTriangle, CreditCard, Minimize2, ShoppingCart, Tag, Trash2 } from 'lucide-react';
import { calculateSaleTotals, formatCurrency } from '@/lib/helpers';
import SaleItemsList from './SaleItemsList';
import PdvCalculator from './PdvCalculator';

const Kbd = ({ children }) => (
  <kbd className="hidden rounded-md border border-current/20 bg-black/10 px-2 py-1 font-mono text-xs font-bold leading-none sm:inline-block">{children}</kbd>
);

export default function SaleSummary({
  sale,
  onPaymentClick,
  onMinimizeClick,
  onDiscardClick,
  onDiscountChange,
  onUpdateQuantity,
  onUpdateWeight,
  onUpdatePrice,
  onDuplicateItem,
  onRemoveItem,
  canDiscount,
  minimizedCount,
  maxMinimized,
  onCalculatorOpenChange,
}) {
  const { subtotal, discount, total, totalItems } = calculateSaleTotals(sale);
  const canMinimize = minimizedCount < maxMinimized;

  return (
    <div className="pdv-sale-summary flex h-full min-h-0 flex-col bg-card">
      <div className="pdv-sale-summary-header flex items-center justify-between px-2.5 py-1.5 sm:px-4 sm:py-2.5">
        <div className="flex items-center gap-2">
          <ShoppingCart className="h-4 w-4 text-accent sm:h-5 sm:w-5" />
          <span className="text-xs font-bold sm:text-sm">Produtos da venda</span>
        </div>
        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground sm:px-2.5 sm:py-1 sm:text-xs">{totalItems} {totalItems === 1 ? 'item' : 'itens'}</span>
      </div>

      {canDiscount && (
        <div className="pdv-sale-discount flex flex-wrap items-center gap-1.5 bg-muted/30 px-3 py-1.5 sm:gap-2 sm:px-5 sm:py-2.5">
          <Tag className="h-4 w-4 text-muted-foreground" />
          <span className="text-xs font-medium text-muted-foreground">Desconto</span>
          <select value={sale.discount_type || 'valor'} onChange={event => onDiscountChange({ ...sale, discount_type: event.target.value })} className="h-8 rounded-lg border border-border bg-card px-2 text-xs focus:outline-none focus:ring-2 focus:ring-accent sm:h-9 sm:text-sm">
            <option value="valor">R$</option>
            <option value="percentual">%</option>
          </select>
          <input type="number" min="0" step="0.01" value={sale.discount_value || ''} onChange={event => onDiscountChange({ ...sale, discount_value: Number.parseFloat(event.target.value) || 0 })} placeholder="0,00" className="h-8 w-24 rounded-lg border border-border bg-card px-2 text-right text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-accent sm:h-9 sm:w-28 sm:px-3 sm:text-sm" />
        </div>
      )}

      <SaleItemsList items={sale.items} onUpdateQuantity={onUpdateQuantity} onUpdateWeight={onUpdateWeight} onUpdatePrice={onUpdatePrice} onDuplicateItem={onDuplicateItem} onRemoveItem={onRemoveItem} />

      <div className="pdv-sale-totals bg-muted/20 px-2.5 py-2 sm:px-4 sm:py-2.5">
        <div className="mb-1.5 flex justify-between text-[11px] text-muted-foreground sm:mb-2 sm:text-xs">
          <span>Subtotal</span>
          <span className="tabular-nums">{formatCurrency(subtotal)}</span>
        </div>
        {discount > 0 && (
          <div className="mb-1.5 flex justify-between text-[11px] text-muted-foreground sm:mb-2 sm:text-xs">
            <span>Desconto</span>
            <span className="tabular-nums">- {formatCurrency(discount)}</span>
          </div>
        )}
        <div className="flex items-end justify-between gap-3 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 sm:rounded-xl sm:px-3.5 sm:py-2.5">
          <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 sm:text-sm">Total da venda</span>
          <span className="text-xl font-black tracking-tight text-emerald-600 tabular-nums dark:text-emerald-400 sm:text-2xl xl:text-3xl">{formatCurrency(total)}</span>
        </div>
      </div>

      <div className="space-y-1.5 p-2 sm:p-2.5">
        <div className="grid grid-cols-3 gap-1.5">
          <button type="button" onClick={onDiscardClick} disabled={!sale.items.length} title="Descartar venda (F6)" className="flex min-h-9 items-center justify-center gap-2 rounded-lg border border-border text-destructive transition-colors hover:bg-destructive/5 disabled:cursor-not-allowed disabled:opacity-30 sm:min-h-10">
            <Trash2 className="h-4 w-4 sm:h-5 sm:w-5" />
            <span className="text-xs font-semibold sm:text-sm">Descartar</span>
            <Kbd>F6</Kbd>
          </button>
          <button type="button" onClick={onMinimizeClick} disabled={!sale.items.length || !canMinimize} title={canMinimize ? 'Minimizar venda (F7)' : `Limite de ${maxMinimized} vendas minimizadas`} className="flex min-h-9 items-center justify-center gap-2 rounded-lg border border-border text-muted-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-30 sm:min-h-10">
            <Minimize2 className="h-4 w-4 sm:h-5 sm:w-5" />
            <span className="text-xs font-semibold sm:text-sm">Minimizar</span>
            <Kbd>F7</Kbd>
          </button>
          <PdvCalculator onOpenChange={onCalculatorOpenChange} />
        </div>
        <button type="button" onClick={onPaymentClick} disabled={!sale.items.length} title="Pagamento (F1)" className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-black text-accent-foreground transition-colors hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-30 sm:min-h-11 sm:text-base xl:min-h-12">
          <CreditCard className="h-5 w-5 sm:h-6 sm:w-6" /> Pagamento <Kbd>F1</Kbd>
        </button>
      </div>

      {!canMinimize && (
        <div className="-mt-1 flex items-center gap-1 px-4 pb-3 text-xs text-orange-600 dark:text-orange-400">
          <AlertTriangle className="h-3.5 w-3.5" /> {maxMinimized === 0 ? 'Vendas simultâneas disponíveis a partir do Profissional.' : `Limite de ${maxMinimized} vendas minimizadas atingido`}
        </div>
      )}
    </div>
  );
}
