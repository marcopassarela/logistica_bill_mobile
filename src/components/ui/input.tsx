import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    const isDateTime =
      type === "date" ||
      type === "time" ||
      type === "datetime-local";

    return (
      <input
        type={type}
        className={cn(
          "box-border min-w-0 w-full rounded-md border border-input bg-transparent text-base shadow-sm file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
          isDateTime
            ? "h-10 min-h-10 px-3 md:h-9 md:min-h-9 md:text-sm"
            : "flex h-10 min-h-10 px-3 py-1 leading-5 md:h-9 md:min-h-9 md:text-sm",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
