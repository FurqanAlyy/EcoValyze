import { useCallback, useEffect, useState } from 'react';

import { getBankAccount } from '@/api/bankAccounts';
import { changePickup, confirmPickup, getPickupDays, getPickupDetails } from '@/api/pickups';
import { useAuth } from '@/auth/AuthProvider';
import { closeChange, goHome, openPickupConfirmed } from '@/sell/navigation';
import type { BankAccount } from '@/types/bankAccount';
import { isLahoreArea, type PickupDay } from '@/types/pickup';
import type { PickupWindow, Submission } from '@/types/submission';
import { messages } from '@/utils/messages';
import { canChangePickup, isWaitingForApproval } from '@/utils/submissions';
import { checkPhone, normalizePhone } from '@/utils/validation';

import { useForm } from './useForm';
import { useRequest } from './useRequest';

const pickupWindows: readonly PickupWindow[] = ['11 am–1 pm', '2–4 pm', '5–7 pm'];

/** The times of one day, or of any day until one is chosen. In the order of the day. */
function getWindows(days: PickupDay[], date: string): PickupWindow[] {
  const shown = days.filter((day) => !date || day.date === date);
  return pickupWindows.filter((window) => shown.some(({ windows }) => windows.includes(window)));
}

/** Everything behind the Schedule pickup screen. */
export function usePickupForm(submissionId: string) {
  const { logOut } = useAuth();
  const { run } = useRequest();
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading');
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [days, setDays] = useState<PickupDay[]>([]);
  const [bankAccount, setBankAccount] = useState<BankAccount | null>(null);
  const form = useForm({
    initialValues: { address: '', area: '', phone: '', date: '', timeWindow: '' },
    validate: (values) => ({
      address: values.address.trim() ? undefined : 'Enter your address.',
      area: values.area ? undefined : 'Choose your area.',
      phone: checkPhone(values.phone),
      date: values.date ? undefined : 'Choose a date.',
      timeWindow: values.timeWindow ? undefined : 'Choose a time window.',
    }),
  });
  const { reset } = form;

  const load = useCallback(
    () =>
      run(
        () => Promise.all([getPickupDetails(submissionId), getBankAccount()]),
        async ([details, bank]) => {
          if (details.ok && bank.ok) {
            const { submission: loaded, contact } = details.data;
            const isChange = loaded.status === 'pickupScheduled';
            // Only an accepted offer can be scheduled, and only before the agent starts.
            if (isChange && !canChangePickup(loaded)) return closeChange();
            if (!isChange && loaded.status !== 'offerAccepted') return goHome();
            // A revised offer is answered first, because it decides the price.
            if (isWaitingForApproval(loaded)) return goHome();
            const current = isChange ? loaded.pickup : undefined;
            const isOffered = details.data.days.some(
              ({ date, windows }) =>
                date === current?.date && windows.includes(current.timeWindow),
            );
            setSubmission(loaded);
            setDays(details.data.days);
            setBankAccount(bank.data);
            reset({
              address: current?.address ?? contact.address,
              area: current?.area ?? contact.area ?? '',
              phone: current?.phone ?? contact.phone,
              // The current time is chosen only if it can still be booked.
              date: isOffered && current ? current.date : '',
              timeWindow: isOffered && current ? current.timeWindow : '',
            });
            setStatus('ready');
            return;
          }
          const errors = [details, bank].map((result) => (result.ok ? null : result.error));
          if (errors.includes('invalidSession')) await logOut();
          else if (errors.includes('notFound')) goHome();
          else setStatus('error');
        },
      ),
    // `reset` only sets state, so a new copy of it does not need a new load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [run, submissionId, logOut],
  );
  useEffect(() => {
    load();
  }, [load]);

  function chooseDate(date: string) {
    form.setValue('date', date);
    const { timeWindow } = form.values;
    const stillFree = getWindows(days, date).some((window) => window === timeWindow);
    if (timeWindow && !stillFree) form.setValue('timeWindow', '');
  }

  /** Keeps the address, area and phone that were entered. */
  async function refreshTimes() {
    const result = await getPickupDays();
    const { date } = form.values;
    if (result.ok) {
      setDays(result.data);
      if (!result.data.some((day) => day.date === date)) form.setValue('date', '');
    }
    form.setValue('timeWindow', '');
    form.setFieldError('timeWindow', messages.timeUnavailable);
  }

  const isChange = submission?.status === 'pickupScheduled';

  const confirm = () =>
    form.submit(
      async (values) => {
        const { address, area, phone, date } = values;
        const timeWindow = pickupWindows.find((window) => window === values.timeWindow);
        if (!isLahoreArea(area) || !timeWindow) {
          return { ok: false, error: 'invalidDetails' } as const;
        }
        const send = isChange ? changePickup : confirmPickup;
        return send(submissionId, {
          address: address.trim(),
          area,
          phone: normalizePhone(phone),
          date,
          timeWindow,
        });
      },
      async (result) => {
        if (result.ok) return isChange ? closeChange() : openPickupConfirmed(submissionId);
        switch (result.error) {
          case 'timeUnavailable':
            return refreshTimes();
          case 'noBankAccount':
            return setBankAccount(null);
          case 'invalidSession':
            return logOut();
          case 'network':
            return form.setFormError(messages.noConnection);
          case 'alreadyStarted':
            return form.setFormError(messages.alreadyStarted);
          case 'invalidDetails':
            return form.setFormError(messages.checkDetails);
          default:
            return form.setFormError(messages.cannotChange);
        }
      },
    );

  return {
    status,
    submission,
    isChange,
    days,
    windows: getWindows(days, form.values.date),
    bankAccount,
    setBankAccount,
    form,
    load,
    chooseDate,
    confirm,
  };
}
