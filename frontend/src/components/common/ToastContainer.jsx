import React from 'react';
import { CheckCircle2, Info, AlertCircle, X } from 'lucide-react';
import { useLifeLink } from '../../context/LifeLinkContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useLifeLink();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'error'
            ? AlertCircle
            : Info;
        const iconColor =
          toast.tone === 'success'
            ? 'text-emerald-600'
            : toast.tone === 'error'
            ? 'text-rose-600'
            : 'text-[#EE4B56]';

        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-3 bg-white border border-[#E7E4DC] shadow-xl rounded-2xl p-4 transition-all"
          >
            <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconColor}`} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[#15171A]">{toast.title}</p>
              {toast.description && (
                <p className="text-xs text-[#525866] mt-0.5 leading-relaxed">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-[#868C98] hover:text-[#15171A] p-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
