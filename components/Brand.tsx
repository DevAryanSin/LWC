import Image from "next/image";

interface BrandProps {
  className?: string;
}

export function Brand({ className = "" }: BrandProps) {
  return (
    <div className={`flex min-w-0 items-center ${className}`}>
      <Image
        src="/gdgoc-logo.png"
        alt="GDG on Campus Galgotias University"
        width={873}
        height={176}
        className="h-[38px] w-auto shrink-0 sm:h-[48px] lg:h-[54px]"
        priority
      />
    </div>
  );
}
