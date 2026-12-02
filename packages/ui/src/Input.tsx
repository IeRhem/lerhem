"use client";

import { useId, useState, type InputHTMLAttributes } from "react";
import { cn } from "./utils";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
  identifierField?: boolean;
}

export function Input({
  id,
  label,
  hint,
  error,
  required,
  type = "text",
  identifierField = false,
  className,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const warningId = `${inputId}-pw-warning`;
  const [showPassword, setShowPassword] = useState(false);

  const isPassword = type === "password";
  const resolvedType = isPassword && showPassword ? "text" : type;

  const describedBy = [
    hint ? hintId : null,
    error ? errorId : null,
  ]
    .filter(Boolean)
    .join(" ") || undefined;

  const identifierAttrs =
    identifierField || type === "email" || type === "url"
      ? {
          autoCorrect: "off",
          autoCapitalize: "none",
          spellCheck: false,
        }
      : {};

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="text-sm font-medium text-foreground"
        >
          {label}
          {required && (
            <span aria-hidden="true" className="ml-1 text-destructive">
              *
            </span>
          )}
        </label>
        {isPassword && (
          <>
            <button
              type="button"
              aria-pressed={showPassword}
              aria-describedby={warningId}
              onClick={() => setShowPassword((prev) => !prev)}
              className="rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {showPassword ? "Hide password" : "Show password"}
            </button>
            <span id={warningId} className="visually-hidden">
              Warning: this will display your password on the screen.
            </span>
          </>
        )}
      </div>
      <input
        id={inputId}
        type={resolvedType}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          "form-control w-full rounded-xl border border-input bg-background px-4 py-3 text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          error && "border-destructive",
          className,
        )}
        {...identifierAttrs}
        {...props}
      />
      {hint && (
        <span id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </span>
      )}
      {error && (
        <p id={errorId} role="status" aria-live="polite" className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
