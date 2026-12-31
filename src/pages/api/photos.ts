import { db } from "@/server/db";
import { handler } from "@/server/handler";

export default handler({
  GET: async (_req, res) => {
    const photos = await db.photos.findMany();
    // São públicas e quase nunca mudam: o navegador guarda por uma hora
    res.setHeader("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400");
    return photos;
  },
});
