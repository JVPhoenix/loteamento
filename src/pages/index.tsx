import HeroPhotos from "@/components/HeroPhotos";
import { Spinner } from "@/components/Loading";
import LoteSelect from "@/components/lotes/LoteSelect";
import LotesMap from "@/components/lotes/LotesMap";
import { Card, Field, money, PhaseTabs, primaryButton, Row, secondaryButton } from "@/components/ui";
import { useLotesData } from "@/context/LotesDataContext";
import { LotesDataInterface, LotesStatus, PageSelector } from "@/types";
import { contacts } from "@/utils/contacts";
import { interestLink } from "@/utils/interest";
import { Check, Images, MapPin, MessageCircle, X } from "lucide-react";
import Head from "next/head";
import Link from "next/link";
import { useState } from "react";
import { twMerge } from "tailwind-merge";

const structure = [
  "Rede elétrica completa",
  "Iluminação pública",
  "Água encanada",
  "Ruas com piçarra e meio-fio",
  "Localização privilegiada",
  "Tudo pronto para você construir",
];

const isFree = (lote: LotesDataInterface) => lote.situation === LotesStatus.Free;

function LotesSection() {
  const { lotesData } = useLotesData();
  const [phase, setPhase] = useState<1 | 2>(2);
  const [chosenPlan, setChosenPlan] = useState(60);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const lotes = (lotesData ?? []).filter((lote) => lote.phase === phase).sort((a, b) => a.value - b.value);
  const free = lotes.filter(isFree);
  const selected = free.filter(({ id }) => selectedIds.includes(id));
  const price = selected.reduce((total, lote) => total + lote.price, 0);
  const plans = phase === 1 ? [12, 24, 36, 48] : [12, 24, 36, 48, 60];
  const plan = Math.min(chosenPlan, Math.max(...plans)); // a 1ª etapa vai só até 48
  const toggle = ({ id }: LotesDataInterface) =>
    setSelectedIds((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]));

  return (
    <section id="lotes" className="mx-auto w-full max-w-7xl scroll-mt-4 px-4 py-10 md:px-6">
      <h2 className="text-3xl font-bold text-yellow1">Escolha o seu lote</h2>
      <p className="mb-4 mt-1">Toque em um lote verde para ver o preço e as parcelas.</p>
      <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
        <Card>
          <PhaseTabs
            phase={phase}
            onChange={(value) => {
              setPhase(value);
              setSelectedIds([]);
            }}
          />
          <LotesMap phase={phase} lotes={lotes} selectedIds={selectedIds} onSelect={toggle} canSelect={isFree} />
        </Card>

        <div aria-live="polite" className="lg:sticky lg:top-4">
          <Card title={selected.length ? selected.map((lote) => lote.label).join(", ") : "Nenhum lote escolhido"}>
            {lotesData && !selected.length && (
              <p>
                A {phase}ª etapa tem <b>{free.length} lotes livres</b>
                {free.length > 0 && (
                  <>
                    , a partir de <b>{money(Math.min(...free.map((lote) => lote.price)))}</b> à vista
                  </>
                )}
                .
              </p>
            )}
            {!lotesData && (
              <p role="status" className="flex items-center gap-3">
                <Spinner className="text-yellow1" /> Carregando os lotes
              </p>
            )}
            <Field label="Ou escolha na lista">
              <LoteSelect lotes={free.filter(({ id }) => !selectedIds.includes(id))} onSelect={toggle} />
            </Field>
            {selected.length > 0 && (
              <>
                <dl className="animate-appear">
                  <Row label="Tamanho">{selected.map((lote) => lote.size).join(", ")}</Row>
                  <Row label="À vista">{money(price)}</Row>
                  <Row label="Entrada (10%)">{money(price / 10)}</Row>
                </dl>
                <fieldset>
                  <legend className="mb-2 font-semibold">Em quantas parcelas você quer?</legend>
                  <div className="flex flex-col gap-2">
                    {plans.map((option) => (
                      <label
                        key={option}
                        className={twMerge(
                          "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-line px-3 py-2 hover:bg-raisedHover",
                          option === plan && "border-yellow1 bg-yellow1/10 hover:bg-yellow1/10",
                        )}
                      >
                        <input
                          type="radio"
                          name="plan"
                          className="h-5 w-5 shrink-0"
                          checked={option === plan}
                          onChange={() => setChosenPlan(option)}
                        />
                        {option} parcelas de
                        <b className="ml-auto font-semibold">{money(price / option)}</b>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <p className="text-sm text-gray-300">
                  As parcelas têm reajuste de 5% ao ano, a partir do segundo ano.
                </p>
                <div>
                  <a className={`${primaryButton} w-full`} href={interestLink(selected, plan)} target="_blank" rel="noreferrer">
                    <MessageCircle size={18} /> Tenho interesse
                  </a>
                  <p className="mt-2 text-sm text-gray-300">
                    Abre o nosso WhatsApp com a mensagem pronta: os lotes, os valores e a parcela que você escolheu.
                  </p>
                </div>
                <button type="button" className={secondaryButton} onClick={() => setSelectedIds([])}>
                  <X size={18} /> Limpar escolha
                </button>
              </>
            )}
          </Card>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <Head>
        <title>Loteamento R. Martins | Lotes em Cocal, Piauí</title>
        <meta
          name="description"
          content="Lotes prontos para construir em Cocal, Piauí, com entrada de 10% e parcelas em até 60 vezes. Veja no mapa os lotes livres e os preços."
        />
      </Head>

      <section className="relative isolate flex min-h-[70vh] items-end text-white">
        <HeroPhotos />
        <div className="mx-auto w-full max-w-7xl px-4 pb-16 pt-10 md:px-6 md:pt-16">
          <h1 className="max-w-2xl text-4xl font-bold leading-tight md:text-6xl">
            Seu lote em Cocal, pronto para construir!
          </h1>
          <p className="mt-4 max-w-xl text-lg md:text-xl">
            Às margens da PI-309, em frente ao Parque Aquático Vale Encantado. Entrada de 10% e parcelas em até 60 vezes.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="#lotes" className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-yellow1 px-6 py-3 font-semibold text-black1 hover:brightness-95 active:scale-[0.98]">
              <MapPin size={20} /> Ver lotes e preços
            </a>
            <a
              href={contacts.whatsapp}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-white/70 bg-black/30 px-6 py-3 font-semibold hover:bg-white hover:text-black1 active:scale-[0.98]"
            >
              <MessageCircle size={20} /> Falar no WhatsApp
            </a>
          </div>
        </div>
      </section>

      <LotesSection />

      <section className="bg-surface">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-10 md:grid-cols-2 md:px-6">
          <div>
            <h2 className="mb-4 text-3xl font-bold text-yellow1">O que já está pronto</h2>
            <ul className="flex flex-col gap-3 text-lg">
              {structure.map((item) => (
                <li key={item} className="flex items-center gap-3">
                  <Check size={20} strokeWidth={3} className="shrink-0 text-yellow1" /> {item}
                </li>
              ))}
            </ul>
            <Link className={`${secondaryButton} mt-6`} href={PageSelector.Photos}>
              <Images size={18} /> Ver fotos do loteamento
            </Link>
          </div>
          <div>
            <h2 className="mb-4 text-3xl font-bold text-yellow1">Como pagar</h2>
            <h3 className="text-lg font-bold">À vista</h3>
            <p className="mb-4">Pagamento do valor integral do lote.</p>
            <h3 className="text-lg font-bold">A prazo</h3>
            <p className="mb-4">
              Entrada de 10% em dinheiro, Pix ou cartão (com acréscimo) e o restante em até 60 parcelas.
            </p>
            <h3 className="text-lg font-bold">Carnê</h3>
            <p>
              As parcelas são pagas em dinheiro no nosso escritório ou por Pix, com o envio do comprovante.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
