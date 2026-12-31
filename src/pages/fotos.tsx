import FadeInImage from "@/components/FadeInImage";
import { Loading } from "@/components/Loading";
import { PageTitle } from "@/components/ui";
import { usePhotosData } from "@/context/PhotosDataContext";

export default function Photos() {
  const photos = usePhotosData()
    ?.filter((photo) => photo.type === "photos")
    .sort((a, b) => a.phase - b.phase || a.value - b.value);

  return (
    <div className="mx-auto w-full max-w-7xl p-4 md:p-6">
      <PageTitle>Fotos</PageTitle>
      <h1 className="mb-4 text-3xl font-bold text-yellow1">Fotos</h1>
      {!photos && <Loading />}
      <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
        {photos?.map((photo) => (
          <figure key={photo.id} className="mb-4 break-inside-avoid overflow-hidden rounded-xl bg-surface">
            <FadeInImage
              src={photo.url}
              alt={`Vista da ${photo.phase}ª etapa`}
              width={photo.width ?? 800}
              height={photo.height ?? 600}
              sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              className="h-auto w-full"
            />
            <figcaption className="p-3 text-sm font-bold">{photo.phase}ª etapa</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
