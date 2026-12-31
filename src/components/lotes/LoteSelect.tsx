import { LotesDataInterface, LotesStatus } from "@/types";
import { inputStyle } from "../ui";

interface LoteSelectInterface {
  lotes: LotesDataInterface[];
  onSelect: (lote: LotesDataInterface) => void;
  id?: string;
}

const groups = [
  { situation: LotesStatus.Free, label: "Livres" },
  { situation: LotesStatus.Blocked, label: "Reservados" },
  { situation: LotesStatus.Sold, label: "Vendidos" },
];

// Mesma escolha do mapa, para quem prefere uma lista ou usa o teclado
export default function LoteSelect({ lotes, onSelect, ...props }: LoteSelectInterface) {
  return (
    <select
      {...props}
      className={inputStyle}
      value=""
      onChange={(e) => {
        const lote = lotes.find(({ id }) => id === e.target.value);
        if (lote) onSelect(lote);
      }}
    >
      <option value="">Escolher lote...</option>
      {groups.map(({ situation, label }) => {
        const options = lotes.filter((lote) => lote.situation === situation);
        return (
          options.length > 0 && (
            <optgroup key={situation} label={label}>
              {options.map((lote) => (
                <option key={lote.id} value={lote.id}>
                  {lote.label}
                  {lote.reservedFor && ` (${lote.reservedFor})`}
                </option>
              ))}
            </optgroup>
          )
        );
      })}
    </select>
  );
}
