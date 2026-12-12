import Image from "next/image";

interface BrandProps {
  className?: string;
  showTagline?: boolean;
}

export function Brand({ className = "", showTagline = true }: BrandProps) {
  return (
    <div className={`flex min-w-0 items-center gap-2.5 ${className}`}>
      <Image
        src="/logo.svg"
        alt="GDG on Campus Galgotias University"
        width={38}
        height={38}
        className="h-[34px] w-[34px] shrink-0 sm:h-[38px] sm:w-[38px]"
        priority
      />
      <div className="flex min-w-0 flex-col">
        <span className="text-[13px] font-semibold leading-tight tracking-[-0.01em] text-ink sm:text-[15px]">
          GDG <span className="font-medium text-slate-500">on Campus Galgotias University</span>
        </span>
        {showTagline ? (
          <span className="mt-1 text-[8.5px] font-semibold uppercase leading-none tracking-[0.22em] text-slate-400 sm:mt-1.5 sm:text-[9px]">
            Learn with Communities
          </span>
        ) : null}
      </div>
    </div>
  );
}
