import React from 'react';
import { clsx } from 'clsx';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, className, id, ...rest }, ref) => {
    const generatedId = React.useId();
    const inputId = id || rest.name || generatedId;
    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-medium text-[#A7A5B5] mb-1.5"
          >
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={clsx(
            'w-full h-11 px-3.5 rounded-xl bg-[#17171F] text-sm text-[#FAF8FF] placeholder:text-[#737186] border transition-colors focus:outline-none',
            error
              ? 'border-rose-500/60 focus:border-rose-400'
              : 'border-white/10 focus:border-[#9B6BFF]',
            className
          )}
          {...rest}
        />
        {error && <p className="mt-1 text-xs text-rose-400">{error}</p>}
        {!error && hint && <p className="mt-1 text-xs text-[#737186]">{hint}</p>}
      </div>
    );
  }
);
Input.displayName = 'Input';
