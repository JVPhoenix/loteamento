import Image, { ImageProps } from "next/image";
import { useState } from "react";
import { twMerge } from "tailwind-merge";

// A foto surge quando termina de baixar, no espaço já reservado
export default function FadeInImage({ className, alt, ...props }: ImageProps) {
  const [ready, setReady] = useState(false);
  return (
    <Image
      {...props}
      alt={alt}
      className={twMerge("transition-opacity duration-500", !ready && "opacity-0", className)}
      onLoad={() => setReady(true)}
      onError={() => setReady(true)}
    />
  );
}
