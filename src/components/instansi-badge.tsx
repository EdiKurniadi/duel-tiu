import { memo, useEffect, useState } from "react";
import type { Instansi } from "@/lib/duel-instansi";

export const InstansiBadge = memo(function InstansiBadge({
  instansi,
  size = "md",
  mystery = false,
  className = "",
}: {
  instansi: Instansi;
  size?: "xs" | "sm" | "md" | "lg";
  mystery?: boolean;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [instansi.code]);

  const dims = {
    xs: "h-7 w-7 p-0.5 rounded-full ring-[1.5px]",
    sm: "h-9 w-9 p-1 rounded-full ring-2",
    md: "h-14 w-14 p-1.5 rounded-2xl ring-2",
    lg: "h-24 w-24 p-2.5 rounded-3xl ring-[3px]",
  }[size];

  const ringColor =
    instansi.group === "Kementerian" ? "ring-[#d6ff43]/85" : "ring-[#dce5ff]/85";

  const logoSrc = `${import.meta.env.BASE_URL}${instansi.logo}`;

  const qBadgeSize = {
    xs: "h-4 w-4 text-[10px]",
    sm: "h-5 w-5 text-xs",
    md: "h-7 w-7 text-sm",
    lg: "h-11 w-11 text-xl",
  }[size];

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-[#fffdf8] shadow-[0_6px_18px_rgba(0,0,0,0.35)] ${dims} ${ringColor} ${className}`}
      title={mystery ? "Lawan acak" : instansi.name}
    >
      {!imgFailed ? (
        <img
          src={logoSrc}
          alt={mystery ? "Logo lawan acak" : `Logo ${instansi.shortName}`}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className={`h-full w-full object-contain transition-opacity duration-300 ${
            mystery ? "opacity-35 blur-[1px]" : "opacity-100"
          }`}
        />
      ) : (
        <span
          className="flex h-full w-full items-center justify-center rounded-full font-extrabold text-[#fffdf8]"
          style={{
            backgroundColor: instansi.color,
            fontSize: size === "lg" ? 28 : size === "md" ? 18 : 11,
          }}
        >
          {mystery ? "?" : instansi.monogram}
        </span>
      )}

      {mystery && (
        <span
          className={`absolute flex items-center justify-center rounded-full border-2 border-[#d6ff43] bg-[#09112b]/90 font-black text-[#d6ff43] shadow-md ${qBadgeSize}`}
        >
          ?
        </span>
      )}
    </div>
  );
});
