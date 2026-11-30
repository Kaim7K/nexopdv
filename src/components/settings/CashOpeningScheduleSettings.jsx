import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { nexoApi } from '@/api/nexoApi';

const DAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const DEFAULT_SCHEDULE = { days: [1, 2, 3, 4, 5], start: '08:00', end: '18:00' };

export default function CashOpeningScheduleSettings() {
  const [schedule, setSchedule] = useState(DEFAULT_SCHEDULE);
  const [enabled, setEnabled] = useState(false);
  const [savedSchedule, setSavedSchedule] = useState(null);
  const [busy, setBusy] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [code, setCode] = useState(null);
  const dirty = JSON.stringify(enabled ? schedule : null) !== JSON.stringify(savedSchedule);

  useEffect(() => {
    let active = true;
    nexoApi.cash.openingSchedule()
      .then(({ schedule: saved }) => {
        if (!active) return;
        setEnabled(Boolean(saved));
        setSavedSchedule(saved);
        if (saved) setSchedule(saved);
        setLoaded(true);
      })
      .catch(error => { if (active) toast.error(error.message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, []);

  const save = async () => {
    if (enabled && (!schedule.days.length || !schedule.start || !schedule.end || schedule.start > schedule.end)) {
      toast.error('Selecione os dias e informe um intervalo válido dentro do mesmo dia.');
      return;
    }
    setBusy(true);
    try {
      const { schedule: saved } = await nexoApi.cash.updateOpeningSchedule(enabled ? schedule : null);
      setSavedSchedule(saved);
      if (saved) setSchedule(saved);
      else setCode(null);
      toast.success('Agenda de abertura salva.');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  };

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
    <div className="mt-3 space-y-3 rounded-lg border border-border p-3">
      <label className="flex items-center justify-between gap-3 text-sm font-bold">
        Restringir a abertura de caixa dos vendedores
        <input type="checkbox" checked={enabled} disabled={busy || !loaded}
          onChange={event => setEnabled(event.target.checked)} className="h-4 w-4 accent-[var(--market-primary)]" />
      </label>
      {enabled && (
        <>
          <fieldset disabled={busy} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <legend className="mb-1.5 text-xs font-semibold">Dias permitidos</legend>
            {DAYS.map((day, index) => (
              <label key={day} className="flex items-center gap-1.5 text-sm">
                <input type="checkbox" checked={schedule.days.includes(index)}
                  onChange={event => {
                    const checked = event.target.checked;
                    setSchedule(previous => ({
                      ...previous,
                      days: checked ? [...previous.days, index].sort() : previous.days.filter(item => item !== index),
                    }));
                  }} />
                {day}
              </label>
            ))}
          </fieldset>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs font-semibold">
              Das
              <input type="time" value={schedule.start} disabled={busy} className="field mt-1"
                onChange={event => setSchedule(previous => ({ ...previous, start: event.target.value }))} />
            </label>
            <label className="text-xs font-semibold">
              Até
              <input type="time" value={schedule.end} disabled={busy} className="field mt-1"
                onChange={event => setSchedule(previous => ({ ...previous, end: event.target.value }))} />
            </label>
          </div>
          <p className="text-xs text-muted-foreground">Horário de Brasília. Fora da agenda, a abertura exige senha.</p>
        </>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy || !dirty || !loaded} onClick={save}
          className="min-h-9 rounded-lg bg-accent px-3 text-xs font-bold text-accent-foreground disabled:opacity-50">
          Salvar agenda
        </button>
        {savedSchedule && (
          <button type="button" disabled={busy} onClick={reveal}
            className="min-h-9 rounded-lg border border-border px-3 text-xs font-bold hover:bg-muted disabled:opacity-50">
            Ver senha atual
          </button>
        )}
      </div>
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
