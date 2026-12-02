interface KuotaLogoProps {
  size?: number;
  hueRotate?: number;
}

export function KuotaLogo({ size = 36, hueRotate = 0 }: KuotaLogoProps) {
  return (
    <img
      src="/kuota-logo.png"
      alt="Kuota"
      width={size}
      height={size}
      style={{
        width: size,
        height: size,
        filter: hueRotate !== 0 ? `hue-rotate(${hueRotate}deg)` : undefined,
      }}
      className="object-contain select-none"
    />
  );
}
