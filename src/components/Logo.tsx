export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="smg" x1="6" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3478F6" /><stop offset="1" stopColor="#20C4D8" />
        </linearGradient>
      </defs>
      <path d="M24 3c9.500 0 17 6.300 17 14.500 0 4.600-2.400 8.300-6.600 9.700 3.200 1.800 5.100 4.900 5.100 8.600C39.500 43.300 33 46 25 46c-7 0-12.900-2-16.500-5.400l5.700-6c2.600 2.300 6.100 3.600 10.100 3.600 2.800 0 4.400-.9 4.400-2.200 0-1.200-1.300-1.900-5.600-2.600C14 32.200 7 29.400 7 21.500 7 11.500 14.500 3 24 3Zm0 9c-4.100 0-8 3.400-8 8 0 2.200 1.500 3.200 6.700 4.200l5 1c4.500.9 6.300-.4 6.300-3.400 0-5.700-4-9.800-10-9.800Z" fill="url(#smg)" fillRule="evenodd" />
    </svg>
  );
}
export function Logo({ light = true, className = "" }: { light?: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark />
      <span className={`text-xl font-bold tracking-tight ${light ? "text-white" : "text-navy"}`} dir="ltr">SmartManager</span>
    </span>
  );
}
