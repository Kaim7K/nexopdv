import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { nexoApi } from '@/api/nexoApi';

export default function CashOpeningCodeSettings() {
  const [code, setCode] = useState(null);
  const [busy, setBusy] = useState(false);

  const reveal = async () => {
    setBusy(true);
    try {
      setCode(await nexoApi.cash.openingCode());
    } catch (error) {
      setCode(null);
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 space-y-2 rounded-lg border border-border p-3">
      <p className="text-xs text-muted-foreground">Use esta senha para autorizar a abertura fora da agenda do vendedor.</p>
      <button type="button" disabled={busy} onClick={reveal}
        className="min-h-9 rounded-lg border border-border px-3 text-xs font-bold hover:bg-muted disabled:opacity-50">
        Ver senha atual
      </button>
      {code && (
        <div className="rounded-lg bg-muted p-3" aria-live="polite">
          <p className="font-mono text-xl font-bold tracking-[0.2em]">{code.code}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {code.used_on
              ? `Válida até 23h59 de ${code.used_on.split('-').reverse().join('/')} (horário de Brasília).`
              : 'Válida até 23h59 do dia em que for usada pela primeira vez.'}
          </p>
        </div>
      )}
    </div>
  );
}
