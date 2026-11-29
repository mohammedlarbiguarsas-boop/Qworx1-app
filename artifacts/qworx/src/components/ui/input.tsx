import * as React from "react";

import { WesternDigitsInput, WesternNumericInput } from "@/components/WesternNumericInput";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    const inputClassName = cn(
      "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
      className,
    );

    if (type === "number") {
      return <WesternNumericInput className={inputClassName} ref={ref} {...props} />;
    }
    if (type === "tel") {
      return <WesternDigitsInput className={inputClassName} ref={ref} {...props} />;
    }

    return (
      <input
        type={type}
        className={inputClassName}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
