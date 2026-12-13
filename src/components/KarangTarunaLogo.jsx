export default function KarangTarunaLogo({ size = 28 }) {
  return (
    <img
      src="/logo-karang-taruna.png"
      alt="Logo Karang Taruna"
      width={size}
      height={size}
      style={{
        width: size,
        height: size,
        objectFit: 'contain',
        display: 'block',
        flexShrink: 0,
      }}
    />
  );
}
