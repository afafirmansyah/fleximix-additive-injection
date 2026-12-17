interface Props {
  size?: number;
  className?: string;
}

export default function HectronicIcon({ size = 32, className = "" }: Props) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 85.0496457 84.9767896"
      className={className}
      aria-hidden="true"
    >
      {/* Red square - brand accent */}
      <rect fill="#db0b31" y="32.7385795" width="14.9222845" height="14.9222845" />
      {/* Black/white parts - use currentColor */}
      <polygon
        fill="currentColor"
        points="70.1187375 0 70.1187375 32.737915 29.8604108 32.737915 29.8604108 47.6601562 70.1187375 47.6601562 70.1187375 84.975647 85.0496457 84.975647 85.0496457 0 70.1187375 0"
      />
      <rect fill="currentColor" x="14.9215519" y=".0049341" width="14.9390378" height="32.7335475" />
      <rect fill="currentColor" x="14.9219562" y="47.6596808" width="14.9390378" height="37.3171087" />
    </svg>
  );
}
