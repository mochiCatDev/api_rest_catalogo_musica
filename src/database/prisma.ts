// Singleton de Prisma: se crea UNA sola vez y se importa en los controladores.
// OJO Prisma 7:
// - PrismaPg (@prisma/adapter-pg) necesita el driver "pg" instalado.
// - PrismaClient se importa desde "../../generated/prisma/client.js"
//   (la carpeta generated/ la crea "npx prisma generate"), NO desde "@prisma/client".
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client.js";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

export default prisma;
