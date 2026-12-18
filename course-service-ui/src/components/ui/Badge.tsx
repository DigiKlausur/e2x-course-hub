interface BadgeProps {
  variant?: "active" | "archived" | "warning" | "error" | "default";
  children: string;
}

const variantClasses: Record<NonNullable<BadgeProps["variant"]>, string> = {
  active: "bg-green-100 text-green-800",
  archived: "bg-gray-100 text-gray-600",
  warning: "bg-amber-100 text-amber-800",
  error: "bg-red-100 text-red-800",
  default: "bg-blue-100 text-blue-800",
};

export function Badge({ variant = "default", children }: BadgeProps) {
  return (
    <span
      className={`px-3 py-1 rounded-full text-xs font-semibold ${variantClasses[variant]}`}
    >
      {children}
    </span>
  );
}
