import type { ReactNode } from "react";

/** A small text button on the left of a dialog footer, for moving between views. */
export function FooterLink({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-sm font-semibold text-hbrs-dark-blue underline"
    >
      {children}
    </button>
  );
}
