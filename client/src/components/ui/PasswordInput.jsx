import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export function PasswordInput({
  value,
  onChange,
  placeholder = '6-digit PIN',
  sixDigitOnly = false,
  className = '',
  required = true,
  autoComplete = 'current-password',
  disabled = false,
  id
}) {
  const [visible, setVisible] = useState(false);

  const handleChange = (e) => {
    if (sixDigitOnly) {
      const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
      onChange({ ...e, target: { ...e.target, value: digits } });
      return;
    }
    onChange(e);
  };

  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        required={required}
        disabled={disabled}
        autoComplete={autoComplete}
        value={value}
        onChange={handleChange}
        placeholder={placeholder}
        {...(sixDigitOnly
          ? {
              inputMode: 'numeric',
              pattern: '\\d{6}',
              minLength: 6,
              maxLength: 6,
              title: 'Enter a mandatory 6-digit numeric password (e.g. 482910)'
            }
          : { minLength: 6 })}
        className={`glass-input w-full rounded-xl pl-3.5 pr-10 py-2.5 text-sm ${sixDigitOnly ? 'font-mono tracking-widest' : ''} ${className}`}
      />
      <button
        type="button"
        tabIndex={-1}
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#71717A] hover:text-[#18181B] hover:bg-[#FAF9F6] cursor-pointer transition-colors"
      >
        {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}
