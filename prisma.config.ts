// Configuracion de Prisma 7 (NO de Prisma 8: ese usa "prisma contract emit").
// Requiere instalados: prisma + dotenv
import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
