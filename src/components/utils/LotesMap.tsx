import { LotesDataInterface, LotesStatus } from "@/types";
import { phase1Paths, phase2Groups, SvgGroup } from "@/types/svg";
import { twMerge } from "tailwind-merge";

interface LotesMapInterface {
  phase: 1 | 2;
  imageUrl?: string;
  lotes: LotesDataInterface[];
  selectedIds: string[];
  onToggle: (lote: LotesDataInterface) => void;
}

const maps: Record<1 | 2, { width: number; height: number; groups: SvgGroup[] }> = {
  1: { width: 3160, height: 1733, groups: [{ paths: phase1Paths }] },
  2: { width: 8379, height: 8919, groups: phase2Groups },
};

const colors: Record<string, string> = {
  [LotesStatus.Free]: "fill-[#00c04b]",
  [LotesStatus.Blocked]: "fill-[#ff9500]",
  [LotesStatus.Sold]: "fill-[#005cdb]",
};

export const mapLegend = [
  { label: "Livre", color: "bg-[#00c04b]" },
  { label: "Reservado", color: "bg-[#ff9500]" },
  { label: "Vendido", color: "bg-[#005cdb]" },
  { label: "Escolhido", color: "bg-[#ff5f5f]" },
];

// As cores ficam atrás da planta, e a camada que recebe o clique fica na frente
export default function LotesMap({ phase, imageUrl, lotes, selectedIds, onToggle }: LotesMapInterface) {
  const { width, height, groups } = maps[phase];
  const byPath = new Map(lotes.map((lote) => [lote.label.replace(/\s+/g, "_"), lote]));

  const layer = (clickable: boolean) =>
    groups.map((group, index) => (
      <g key={index} transform={group.transform}>
        {group.paths.map(({ id, d }) => {
          const lote = byPath.get(id);
          const selected = !!lote && selectedIds.includes(lote.id);
          if (!clickable) {
            const color = selected ? "fill-[#ff5f5f]" : colors[lote?.situation ?? LotesStatus.Sold];
            return <path key={id} d={d} className={twMerge("transition-colors", color)} />;
          }
          const available = !!lote && lote.situation !== LotesStatus.Sold;
          return (
            <path
              key={id}
              data-lote={id}
              d={d}
              className={available ? "fill-black opacity-0 hover:opacity-20 cursor-pointer" : "fill-transparent"}
              onClick={() => available && onToggle(lote)}
            >
              <title>
                {lote
                  ? `${lote.label} (${lote.situation === LotesStatus.Blocked ? "reservado" : lote.situation})`
                  : id.replace(/_/g, " ")}
              </title>
            </path>
          );
        })}
      </g>
    ));

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto bg-white" aria-label={`Mapa da ${phase}ª etapa`}>
      {layer(false)}
      {imageUrl && (
        <image href={imageUrl} width={width} height={height} preserveAspectRatio="none" className="pointer-events-none" />
      )}
      {layer(true)}
    </svg>
  );
}
