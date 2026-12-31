import { db } from "@/server/db";
import { handler } from "@/server/handler";

export default handler({ GET: () => db.photos.findMany() });
