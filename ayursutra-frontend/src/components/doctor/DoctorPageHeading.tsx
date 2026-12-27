import type { ReactNode } from "react";

interface DoctorPageHeadingProps {
  title: ReactNode;
  subtitle?: ReactNode;
  className?: string;
}

/** Shared page heading and subtitle typography for Doctor module pages. */
export function DoctorPageHeading({
  title,
  subtitle,
  className = "",
}: DoctorPageHeadingProps) {
  return (
    <div className={className}>
      <h1 className="text-[27px] font-semibold leading-[1.2] tracking-tight text-[#173F32] md:text-[31px]">
        {title}
      </h1>
      {subtitle && (
        <p className="mt-1.5 text-sm font-normal text-[#766F63] md:text-[15px]">
          {subtitle}
        </p>
      )}
    </div>
  );
}
