import Image from "next/image";

interface BrandProps {
  className?: string;
  showTagline?: boolean;
}

export function Brand({ className = "", showTagline = true }: BrandProps) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <Image
        src="/logo.svg"
        alt=""
        width={38}
        height={38}
        className="h-[34px] w-[34px] shrink-0 sm:h-[38px] sm:w-[38px]"
        priority
      />
      <div className="flex flex-col">
        <span className="text-[14px] font-semibold leading-none tracking-[-0.01em] text-ink sm:text-[15px]">
          GDG <span className="font-medium text-slate-500">on Campus</span>
        </span>
        {showTagline ? (
          <span className="mt-1.5 text-[8.5px] font-semibold uppercase leading-none tracking-[0.22em] text-slate-400 sm:text-[9px]">
            Learn with Communities
          </span>
        ) : null}
      </div>
    </div>
  );
}
