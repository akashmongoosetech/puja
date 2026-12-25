import { Check } from 'lucide-react';
import { LIFECYCLE_STEPS, getLifecycleIndex, formatShortDate } from '../utils/bookingLogic';
import type { StatusHistoryEntry } from '../types/models';

interface BookingTimelineProps {
  status: string;
  history: StatusHistoryEntry[];
}

export function BookingTimeline({ status, history }: BookingTimelineProps) {
  const activeIdx = getLifecycleIndex(status);

  if (activeIdx === -2) {
    return (
      <div className="py-3 px-4 border border-rose-200 bg-rose-50/70 rounded-md text-sm text-rose-900">
        Current status: <strong className="font-semibold">{status}</strong>
        {history.length > 0 && (
          <p className="text-xs mt-1 text-rose-800">{history[history.length - 1].note}</p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ol className="grid grid-cols-2 sm:grid-cols-5 gap-3" aria-label="Booking progress">
        {LIFECYCLE_STEPS.map((step, idx) => {
          const done = activeIdx >= idx;
          const current = activeIdx === idx;
          return (
            <li key={step} className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono shrink-0 border ${
                    done
                      ? 'bg-[#C2560A] border-[#C2560A] text-white'
                      : 'bg-white border-[#D6CCBC] text-[#8C8275]'
                  }`}
                >
                  {done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                </span>
                <span className={`text-xs font-medium ${current ? 'text-[#221F1D]' : done ? 'text-[#4A433B]' : 'text-[#8C8275]'}`}>
                  {step}
                </span>
              </div>
              <div className={`h-0.5 w-full ${done ? 'bg-[#C2560A]' : 'bg-[#E4DCCD]'}`} />
            </li>
          );
        })}
      </ol>

      {history.length > 0 && (
        <div className="pt-2 space-y-1.5 text-xs text-[#5F564D] border-t border-[#E4DCCD]/80">
          {history.slice(-3).reverse().map((h, idx) => (
            <div key={idx} className="flex items-start justify-between gap-4">
              <span>
                <strong className="font-medium text-[#221F1D]">{h.status}</strong> — {h.note}
              </span>
              <span className="font-mono tabular-nums whitespace-nowrap shrink-0 text-[#7A7065]">
                {formatShortDate(h.timestamp)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
