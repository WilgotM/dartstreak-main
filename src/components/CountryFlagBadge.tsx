import { cn } from "@/lib/utils";

interface CountryFlagBadgeProps {
  countryCode?: string | null;
  className?: string;
  size?: "sm" | "md";
}

export default function CountryFlagBadge({
  countryCode,
  className,
  size = "sm",
}: CountryFlagBadgeProps) {
  if (!countryCode || !/^[a-z]{2}$/i.test(countryCode)) return null;
  const code = countryCode.toUpperCase();
  const flag = String.fromCodePoint(
    ...Array.from(code, (letter) => 127397 + letter.charCodeAt(0)),
  );
  return (
    <span
      aria-label={code}
      role="img"
      className={cn(
        "inline-flex items-center justify-center leading-none",
        size === "md" ? "text-xl" : "text-base",
        className,
      )}
    >
      {flag}
    </span>
  );
}
