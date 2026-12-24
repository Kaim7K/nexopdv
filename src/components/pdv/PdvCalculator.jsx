import React, { useEffect, useRef, useState } from 'react';
import { Calculator, Minus, X } from 'lucide-react';

const operators = { '+': '+', '-': '−', '*': '×', '/': '÷' };
const calculate = (left, operator, right) => {
  if (operator === '+') return left + right;
  if (operator === '-') return left - right;
  if (operator === '*') return left * right;
  if (operator === '/') return right === 0 ? NaN : left / right;
  return right;
};
const cleanNumber = (value) => String(Number.isFinite(value) ? Number(value.toPrecision(12)) : 0);

export default function PdvCalculator({ onOpenChange }) {
  const [open, setOpen] = useState(false);
  const [display, setDisplay] = useState('0');
  const [stored, setStored] = useState(null);
  const [operator, setOperator] = useState(null);
  const [replace, setReplace] = useState(false);
  const [position, setPosition] = useState({ x: null, y: null });
  const dragRef = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => {
    if (open && position.x === null) {
      setPosition({ x: Math.max(12, window.innerWidth - 272), y: Math.max(96, window.innerHeight - 390) });
    }
  }, [open, position.x]);
  useEffect(() => { onOpenChange?.(open); }, [open, onOpenChange]);
  useEffect(() => {
    const move = (event) => {
      if (!dragRef.current) return;
      const { startX, startY, x, y } = dragRef.current;
      setPosition({
        x: Math.min(Math.max(0, x + event.clientX - startX), window.innerWidth - (panelRef.current?.offsetWidth || 260)),
        y: Math.min(Math.max(0, y + event.clientY - startY), window.innerHeight - (panelRef.current?.offsetHeight || 300)),
      });
    };
    const end = () => { dragRef.current = null; };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); };
  }, []);

  const digit = (value) => setDisplay((current) => {
    if (replace) { setReplace(false); return value === '.' ? '0.' : value; }
    if (value === '.' && current.includes('.')) return current;
    return current === '0' && value !== '.' ? value : current + value;
  });
  const chooseOperator = (next) => {
    const value = Number(display);
    if (operator && stored !== null && !replace) {
      const result = calculate(stored, operator, value);
      setStored(result); setDisplay(cleanNumber(result));
    } else setStored(value);
    setOperator(next); setReplace(true);
  };
  const equals = () => {
    if (!operator || stored === null) return;
    setDisplay(cleanNumber(calculate(stored, operator, Number(display))));
    setStored(null); setOperator(null); setReplace(true);
  };
  const clear = () => { setDisplay('0'); setStored(null); setOperator(null); setReplace(false); };
  const backspace = () => setDisplay((value) => value.length > 1 ? value.slice(0, -1) : '0');
  const handleKeyDown = (event) => {
    const key = event.key;
    const normalized = key === ',' ? '.' : key;
    if (/^[0-9.]$/.test(normalized)) { event.preventDefault(); event.stopPropagation(); digit(normalized); }
    else if (['+', '-', '*', '/', 'x', 'X'].includes(key)) { event.preventDefault(); event.stopPropagation(); chooseOperator(key === 'x' || key === 'X' ? '*' : key); }
    else if (key === 'Enter' || key === '=') { event.preventDefault(); event.stopPropagation(); equals(); }
    else if (key === 'Escape') { event.preventDefault(); event.stopPropagation(); clear(); }
    else if (key === 'Backspace') { event.preventDefault(); event.stopPropagation(); backspace(); }
  };

  const buttons = [
    ['C', clear, 'text-rose-700'], ['⌫', backspace, ''], ['÷', () => chooseOperator('/'), 'text-emerald-700'], ['×', () => chooseOperator('*'), 'text-emerald-700'],
    ['7', () => digit('7')], ['8', () => digit('8')], ['9', () => digit('9')], ['−', () => chooseOperator('-'), 'text-emerald-700'],
    ['4', () => digit('4')], ['5', () => digit('5')], ['6', () => digit('6')], ['+', () => chooseOperator('+'), 'text-emerald-700'],
    ['1', () => digit('1')], ['2', () => digit('2')], ['3', () => digit('3')], ['=', equals, 'bg-emerald-600 text-white row-span-2'],
    ['0', () => digit('0'), 'col-span-2'], [',', () => digit('.')],
  ];

  return open ? (
    <section ref={panelRef} onKeyDown={handleKeyDown} aria-label="Calculadora do PDV" className="fixed z-[60] w-64 overflow-hidden rounded-2xl border border-emerald-700/20 bg-card shadow-2xl" style={{ left: position.x ?? Math.max(12, window.innerWidth - 272), top: position.y ?? Math.max(96, window.innerHeight - 390) }}>
      <header onPointerDown={(event) => { if (event.target.closest('button')) return; dragRef.current = { startX: event.clientX, startY: event.clientY, x: position.x ?? window.innerWidth - 272, y: position.y ?? window.innerHeight - 390 }; }} className="flex cursor-move touch-none items-center justify-between bg-emerald-700 px-3 py-2.5 text-white">
        <span className="flex items-center gap-2 text-sm font-bold"><Calculator className="h-4 w-4" /> Calculadora</span>
        <span className="flex"><button type="button" aria-label="Minimizar calculadora" onClick={() => setOpen(false)} className="rounded p-1 hover:bg-white/15"><Minus className="h-4 w-4" /></button><button type="button" aria-label="Fechar calculadora" onClick={() => { setOpen(false); clear(); }} className="rounded p-1 hover:bg-white/15"><X className="h-4 w-4" /></button></span>
      </header>
      <div className="p-3">
        <div className="mb-3 overflow-hidden rounded-xl border border-border bg-muted px-3 py-2 text-right">
          <div aria-live="polite" className="min-h-5 truncate text-xs font-semibold text-muted-foreground">
            {stored === null ? <span className="opacity-50">Digite uma conta</span> : <>{String(stored).replace('.', ',')} <span className="text-emerald-700 dark:text-emerald-300">{operators[operator]}</span> {replace ? '' : display.replace('.', ',')}</>}
          </div>
          <input autoFocus aria-label="Visor da calculadora" inputMode="decimal" value={display.replace('.', ',')} onChange={(event) => { const value = event.target.value.replace(',', '.'); if (/^\d*\.?\d*$/.test(value)) { setDisplay(value || '0'); setReplace(false); } }} className="mt-1 h-10 w-full bg-transparent text-right text-3xl font-bold tabular-nums outline-none" />
          {operator && <div className="mt-1 text-right text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Operação {operators[operator]}</div>}
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {buttons.map(([label, action, style = '']) => <button key={label} type="button" onClick={action} className={`h-11 rounded-lg bg-muted text-base font-bold transition hover:bg-emerald-100 ${style}`}>{label}</button>)}
        </div>
        <p className="mt-2 text-center text-[10px] text-muted-foreground">Teclado: números, + − × ÷, Enter, Backspace</p>
      </div>
    </section>
  ) : (
    <button type="button" aria-label="Abrir calculadora" onClick={() => setOpen(true)} className="flex min-h-9 items-center justify-center gap-2 rounded-lg border border-emerald-700/25 text-emerald-800 transition-colors hover:bg-emerald-50 dark:text-emerald-300 sm:min-h-10"><Calculator className="h-4 w-4 sm:h-5 sm:w-5" /><span className="text-xs font-semibold sm:text-sm">Calculadora</span></button>
  );
}
