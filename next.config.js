/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Outros sites não podem mostrar este dentro de uma moldura, para enganar quem clica
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
      ],
    },
  ],
  // Endereços do site antigo que podem estar salvos nos favoritos
  redirects: async () =>
    [
      ["/etapa:numero(\\d)", "/#lotes"],
      ["/meu-perfil", "/cliente"],
      ["/admin/buscar", "/admin/clientes"],
      ["/admin/novo-cliente", "/admin/nova-venda"],
      ["/admin/reservas/:pagina", "/admin/lotes"],
      ["/admin/reajuste/:pagina", "/admin/simulacoes"],
      ["/admin/orcamentos-personalizados", "/admin/simulacoes"],
    ].map(([source, destination]) => ({ source, destination, permanent: false })),
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "i.imgur.com",
        pathname: "**",
      },
    ],
  },
};
module.exports = nextConfig;
