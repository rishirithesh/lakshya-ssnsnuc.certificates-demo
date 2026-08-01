import { forwardRef } from "react";
import clsx from "clsx";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "stamp" | "brand";
type Size = "sm" | "md" | "lg";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

const variantClasses: Record<Variant, string> = {
  primary:
    "bg-void-900 text-paper-50 hover:bg-void-800 active:bg-void-950 disabled:bg-graphite-400",
  secondary:
    "bg-paper-50 text-void-900 border border-void-900/15 hover:border-void-900/30 hover:bg-paper-100",
  ghost: "bg-transparent text-graphite-500 hover:bg-void-900/5 hover:text-void-900",
  danger: "bg-danger-500 text-paper-50 hover:bg-danger-600",
  stamp:
    "bg-copper-500 text-paper-50 hover:bg-copper-600 shadow-[0_2px_0_0_rgba(0,0,0,0.15)] active:translate-y-px active:shadow-none",
  brand:
    "bg-ssn-500 text-ssnAccent-100 hover:bg-ssn-600 shadow-panel active:translate-y-px",
};

const sizeClasses: Record<Size, string> = {
  sm: "text-xs px-2.5 py-1.5 gap-1.5 rounded-md",
  md: "text-sm px-3.5 py-2 gap-2 rounded-md",
  lg: "text-base px-5 py-2.5 gap-2 rounded-lg",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "secondary", size = "md", ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={clsx(
          "inline-flex items-center justify-center font-medium transition-colors duration-100 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap",
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export function IconButton({
  className,
  active,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      className={clsx(
        "inline-flex items-center justify-center w-8 h-8 rounded-md transition-colors duration-100",
        active
          ? "bg-rule-500 text-paper-50"
          : "text-graphite-500 hover:bg-void-900/5 hover:text-void-900",
        className
      )}
      {...props}
    />
  );
}
