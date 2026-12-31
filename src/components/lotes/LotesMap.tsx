import { usePhotosData } from "@/context/PhotosDataContext";
import { LotesDataInterface, LotesStatus } from "@/types";
import { phase1Paths, phase2Groups, SvgGroup } from "@/types/svg";
import { twMerge } from "tailwind-merge";

interface LotesMapInterface {
  phase: 1 | 2;
  lotes: LotesDataInterface[];
  selectedIds: string[];
  onSelect: (lote: LotesDataInterface) => void;
  canSelect: (lote: LotesDataInterface) => boolean;
  showReserved?: boolean; // para o público, reservado aparece como vendido
}

const maps: Record<1 | 2, { width: number; height: number; groups: SvgGroup[] }> = {
  1: { width: 3160, height: 1733, groups: [{ paths: phase1Paths }] },
  2: { width: 8379, height: 8919, groups: phase2Groups },
};

const legend = {
  [LotesStatus.Free]: { label: "Livre", fill: "fill-[#00c04b]", bg: "bg-[#00c04b]" },
  [LotesStatus.Blocked]: { label: "Reservado", fill: "fill-[#ff9500]", bg: "bg-[#ff9500]" },
  [LotesStatus.Sold]: { label: "Vendido", fill: "fill-[#005cdb]", bg: "bg-[#005cdb]" },
  selected: { label: "Escolhido", fill: "fill-[#ff5f5f]", bg: "bg-[#ff5f5f]" },
};

// As cores ficam atrás da planta, e a camada que recebe o clique fica na frente
export default function LotesMap(props: LotesMapInterface) {
  const { phase, lotes, selectedIds, onSelect, canSelect, showReserved } = props;
  const { width, height, groups } = maps[phase];
  const byPath = new Map(lotes.map((lote) => [lote.label.replace(/\s+/g, "_"), lote]));
  const image = usePhotosData()
    ?.filter((photo) => photo.phase === phase && photo.type === "showcase")
    .sort((a, b) => a.value - b.value)[0]?.url;

  const look = (lote?: LotesDataInterface) => {
    if (lote && selectedIds.includes(lote.id)) return legend.selected;
    if (lote?.situation === LotesStatus.Free) return legend[LotesStatus.Free];
    if (lote?.situation === LotesStatus.Blocked && showReserved) return legend[LotesStatus.Blocked];
    return legend[LotesStatus.Sold];
  };

  const layer = (clickable: boolean) =>
    groups.map((group, index) => (
      <g key={index} transform={group.transform}>
        {group.paths.map(({ id, d }) => {
          const lote = byPath.get(id);
          if (!clickable) return <path key={id} d={d} className={twMerge("transition-colors duration-300", look(lote).fill)} />;

          const available = !!lote && canSelect(lote);
          return (
            <path
              key={id}
              data-lote={id}
              d={d}
              className={available ? "cursor-pointer fill-black opacity-0 transition-opacity hover:opacity-20" : "fill-transparent"}
              onClick={() => available && onSelect(lote)}
            >
              <title>{`${id.replace(/_/g, " ")} (${look(lote).label.toLowerCase()})`}</title>
            </path>
          );
        })}
      </g>
    ));

  return (
    <>
      <div className="overflow-hidden rounded-lg border border-line">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full bg-white"
          role="img"
          aria-label={`Mapa da ${phase}ª etapa`}
        >
          {layer(false)}
          {image && (
            <image
              href={image}
              width={width}
              height={height}
              preserveAspectRatio="none"
              className="pointer-events-none animate-appear"
            />
          )}
          {layer(true)}
        </svg>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {Object.entries(legend)
          .filter(([key]) => key !== LotesStatus.Blocked || showReserved)
          .map(([key, { label, bg }]) => (
            <li key={key} className="flex items-center gap-2">
              <span className={twMerge("h-4 w-4 rounded", bg)} /> {label}
            </li>
          ))}
      </ul>
    </>
  );
}
