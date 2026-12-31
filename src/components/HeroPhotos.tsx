import { Pause, Play } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { twMerge } from "tailwind-merge";

const photos = ["/capa-1.webp", "/capa-2.webp", "/capa-3.webp"];
const SECONDS = 6;

// Fotos de fundo que se alternam sozinhas. Quem pediu menos animação no aparelho vê a primeira parada.
export default function HeroPhotos() {
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setCurrent((index) => (index + 1) % photos.length), SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [playing, current]);

  return (
    <>
      {photos.map((photo, index) => (
        <Image
          key={photo}
          src={photo}
          alt=""
          fill
          priority={index === 0}
          sizes="100vw"
          className={twMerge(
            "-z-20 object-cover opacity-0 transition-opacity duration-1000 motion-reduce:transition-none",
            index === current && "opacity-100",
          )}
        />
      ))}
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/50 to-black/10" />
      <div className="absolute bottom-3 right-4 flex items-center md:right-6">
        {photos.map((photo, index) => (
          <button
            key={photo}
            type="button"
            aria-label={`Mostrar a foto ${index + 1} de ${photos.length}`}
            aria-current={index === current}
            className="flex h-11 w-11 items-center justify-center"
            onClick={() => setCurrent(index)}
          >
            <span className={twMerge("block h-3 w-3 rounded-full bg-white/60", index === current && "bg-yellow1")} />
          </button>
        ))}
        <button
          type="button"
          aria-label={playing ? "Pausar as fotos" : "Passar as fotos"}
          title={playing ? "Pausar" : "Passar"}
          className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-white/15"
          onClick={() => setPlaying(!playing)}
        >
          {playing ? <Pause size={18} /> : <Play size={18} />}
        </button>
      </div>
    </>
  );
}
