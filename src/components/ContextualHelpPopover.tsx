import React, { useState, useRef, useEffect } from 'react';
import { HelpCircle, X } from 'lucide-react';

interface ContextualHelpPopoverProps {
  title: string;
  description: string;
  formula?: string;
}

export const ContextualHelpPopover: React.FC<ContextualHelpPopoverProps> = ({
  title,
  description,
  formula,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label={`Penjelasan istilah ${title}`}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-sky-600 focus-visible:outline-2 focus-visible:outline-sky-600 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-sky-400"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={title}
          className="absolute left-0 top-6 z-50 w-72 rounded-lg border border-slate-200 bg-white p-3.5 text-left shadow-lg dark:border-slate-700 dark:bg-slate-900"
        >
          <div className="mb-1.5 flex items-start justify-between gap-2">
            <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              {title}
            </h4>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
              aria-label="Tutup penjelasan"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {description}
          </p>
          {formula && (
            <div className="mt-2 rounded bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {formula}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
