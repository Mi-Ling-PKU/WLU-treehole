"use client";

import { useRef } from "react";

export function CodeInput({
  id,
  value,
  onChange,
  label
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, index) => value[index] ?? "");

  function focusCell(index: number) {
    inputsRef.current[Math.max(0, Math.min(5, index))]?.focus();
  }

  function handleChange(index: number, rawValue: string) {
    const numeric = rawValue.replace(/\D/g, "");
    const nextDigits = digits.slice();
    if (!numeric) {
      nextDigits[index] = "";
      onChange(nextDigits.join(""));
      return;
    }
    let cursor = index;
    for (const digit of numeric) {
      if (cursor >= 6) {
        break;
      }
      nextDigits[cursor] = digit;
      cursor += 1;
    }
    onChange(nextDigits.join(""));
    focusCell(cursor);
  }

  function handleKeyDown(index: number, event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      event.preventDefault();
      const nextDigits = digits.slice();
      nextDigits[index - 1] = "";
      onChange(nextDigits.join(""));
      focusCell(index - 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusCell(index - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      focusCell(index + 1);
    }
  }

  function handlePaste(index: number, event: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) {
      return;
    }
    event.preventDefault();
    const start = pasted.length >= 6 ? 0 : index;
    const nextDigits = digits.slice();
    for (let offset = 0; offset < pasted.length && start + offset < 6; offset += 1) {
      nextDigits[start + offset] = pasted[offset];
    }
    onChange(nextDigits.join(""));
    focusCell(start + pasted.length);
  }

  return (
    <div className="grid grid-cols-6 gap-2">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(element) => {
            inputsRef.current[index] = element;
          }}
          id={index === 0 ? id : `${id}-${index + 1}`}
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          required
          pattern="\d"
          maxLength={1}
          value={digit}
          aria-label={`${label} ${index + 1}`}
          onChange={(event) => handleChange(index, event.target.value)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={(event) => handlePaste(index, event)}
          onFocus={(event) => event.currentTarget.select()}
          className="focus-ring h-12 w-full rounded-md border border-ink/15 bg-paper text-center text-lg font-semibold text-ink"
        />
      ))}
    </div>
  );
}
