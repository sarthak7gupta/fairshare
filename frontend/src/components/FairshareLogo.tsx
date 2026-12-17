import { Coins } from "lucide-react";

type Size = "sm" | "md" | "lg";

const BOX: Record<Size, string> = {
  sm: "h-7 w-7 rounded-lg",
  md: "h-9 w-9 rounded-xl",
  lg: "h-12 w-12 rounded-2xl",
};

const ICON: Record<Size, string> = {
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-7 w-7",
};

interface Props {
  size?: Size;
  showWordmark?: boolean;
  /** Default emerald tile; pass classes for themed headers (e.g. Market Day band) */
  boxClassName?: string;
  iconClassName?: string;
  wordmarkClassName?: string;
}

export function FairshareLogo({
  size = "sm",
  showWordmark = true,
  boxClassName = "bg-emerald-600 text-white shadow-sm",
  iconClassName,
  wordmarkClassName = "font-bold tracking-tight",
}: Props) {
  return (
    <span className="inline-flex items-center gap-2 shrink-0">
      <span
        className={`flex items-center justify-center ${BOX[size]} ${boxClassName}`}
        aria-hidden
      >
        <Coins className={`${ICON[size]} ${iconClassName ?? ""}`} />
      </span>
      {showWordmark && <span className={wordmarkClassName}>Fairshare</span>}
    </span>
  );
}
