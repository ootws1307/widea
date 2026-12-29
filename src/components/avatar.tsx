import Image from "next/image";

export function Avatar({ image, size }: { image?: string | null; size: number }) {
  if (!image) {
    return (
      <span
        aria-hidden
        className="inline-block shrink-0 rounded-full bg-line"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <Image src={image} alt="" width={size} height={size} className="shrink-0 rounded-full" />
  );
}
