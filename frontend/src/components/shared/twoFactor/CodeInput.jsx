/* eslint-disable react/prop-types */
import { forwardRef } from "react";

const CODE_LENGTH = 6;

const cleanCode = (value) => String(value || "").replace(/\D/g, "").slice(0, CODE_LENGTH);

const CodeInput = forwardRef(function CodeInput(
  { id, value, onChange, disabled, label, describedBy },
  ref
) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-xs font-bold text-gray-700">
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={id}
        name="code"
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="one-time-code"
        maxLength={CODE_LENGTH + 2}
        value={value}
        onChange={(e) => onChange(cleanCode(e.target.value))}
        onPaste={(e) => {
          const pasted = e.clipboardData && e.clipboardData.getData("text");
          if (pasted) {
            e.preventDefault();
            onChange(cleanCode(pasted));
          }
        }}
        disabled={disabled}
        aria-describedby={describedBy}
        placeholder="123456"
        className="w-full border border-gray-300 rounded-xl px-4 py-3 text-center text-2xl font-bold tracking-[0.4em] text-gray-900 bg-white focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition disabled:bg-gray-100 disabled:text-gray-400 tabular-nums"
      />
    </div>
  );
});

export default CodeInput;
