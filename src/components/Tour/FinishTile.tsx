import type { ReactNode } from "react";
import Link from "next/link";

/** One of the closing card's ways on: an icon, a name and a line on it. */
export const FinishTile = ({ icon, title, detail, onClick, href, primary = false }: { icon: ReactNode; title: string; detail: string; onClick?: () => void; href?: string; primary?: boolean }) => {
  const className = `flex items-start gap-3 rounded-xl border p-3.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
    primary ? "border-primary bg-primary text-white hover:bg-opacity-90" : "border-stroke bg-white text-black hover:border-primary hover:bg-primary/5 dark:border-strokedark dark:bg-boxdark dark:text-white"
  }`;
  const inner = (
    <>
      <span className={`mt-0.5 shrink-0 ${primary ? "text-white" : "text-primary"}`} aria-hidden>
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block font-semibold">{title}</span>
        <span className={`block text-sm ${primary ? "text-white/85" : "text-body dark:text-bodydark"}`}>{detail}</span>
      </span>
    </>
  );
  return href ? (
    <Link href={href} className={className}>
      {inner}
    </Link>
  ) : (
    <button type="button" className={className} onClick={onClick}>
      {inner}
    </button>
  );
};
