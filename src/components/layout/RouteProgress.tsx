import { useRouter } from "next/router";
import { useEffect, useState } from "react";

// Barra no alto da tela enquanto a próxima página é baixada
export default function RouteProgress() {
  const { events } = useRouter();
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    const start = (_url: string, { shallow }: { shallow: boolean }) => !shallow && setMoving(true);
    const stop = () => setMoving(false);
    events.on("routeChangeStart", start);
    events.on("routeChangeComplete", stop);
    events.on("routeChangeError", stop);
    return () => {
      events.off("routeChangeStart", start);
      events.off("routeChangeComplete", stop);
      events.off("routeChangeError", stop);
    };
  }, [events]);

  return moving ? (
    <div aria-hidden className="fixed inset-x-0 top-0 z-50 h-1 origin-left animate-progress bg-yellow1" />
  ) : null;
}
