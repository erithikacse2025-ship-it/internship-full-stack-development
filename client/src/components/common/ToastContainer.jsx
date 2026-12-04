import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { useToast } from '../../context/ToastContext';

const ICONS = {
  success: { icon: CheckCircle2, style: 'border-emerald-200 bg-emerald-50/95 text-emerald-900', iconColor: 'text-emerald-600' },
  error: { icon: AlertCircle, style: 'border-rose-200 bg-rose-50/95 text-rose-900', iconColor: 'text-rose-600' },
  warning: { icon: AlertTriangle, style: 'border-amber-200 bg-amber-50/95 text-amber-900', iconColor: 'text-amber-600' },
  info: { icon: Info, style: 'border-blue-200 bg-blue-50/95 text-blue-900', iconColor: 'text-blue-600' },
};

export default function ToastContainer() {
  const { toasts, removeToast } = useToast();

  if (!toasts.length) return null;

  return (
    <div className="fixed right-4 top-4 z-[100] flex w-full max-w-sm flex-col gap-2.5 pointer-events-none">
      {toasts.map((item) => {
        const config = ICONS[item.type] || ICONS.info;
        const Icon = config.icon;
        return (
          <div
            key={item.id}
            className={`pointer-events-auto animate-slide-in flex items-start gap-3 rounded-xl border p-3.5 shadow-lg backdrop-blur-sm ${config.style}`}
          >
            <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${config.iconColor}`} />
            <div className="min-w-0 flex-1">
              {item.title && <p className="text-xs font-semibold">{item.title}</p>}
              <p className="text-xs opacity-90 leading-relaxed">{item.message}</p>
            </div>
            <button
              type="button"
              onClick={() => removeToast(item.id)}
              className="rounded p-0.5 opacity-60 hover:opacity-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
