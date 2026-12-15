"use client";

import { useState } from "react";
import { formatPhoneInput } from "@/lib/phone";

/** Mobile number field that only accepts the 111-111-1111 pattern. */
export function PhoneInput({
  id,
  name,
  className = "field",
  defaultValue = "",
  required = true,
}: {
  id?: string;
  name: string;
  className?: string;
  defaultValue?: string;
  required?: boolean;
}) {
  const [value, setValue] = useState(() => formatPhoneInput(defaultValue));
  return (
    <input
      id={id}
      name={name}
      type="tel"
      inputMode="numeric"
      autoComplete="tel-national"
      className={className}
      placeholder="111-111-1111"
      pattern="\d{3}-\d{3}-\d{4}"
      title="Use the format 111-111-1111"
      maxLength={12}
      value={value}
      onChange={(e) => setValue(formatPhoneInput(e.target.value))}
      required={required}
    />
  );
}
