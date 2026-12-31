import packageInfo from "../../../package.json";

export const Credits = () => (
  <>
    © 2022-{new Date().getFullYear()} Loteamento R. Martins · Versão {packageInfo.version}, por{" "}
    <a
      className="underline underline-offset-4 hover:text-yellow1"
      href="https://github.com/JVPhoenix"
      target="_blank"
      rel="noreferrer"
    >
      João Vitor Oliveira
    </a>
  </>
);
