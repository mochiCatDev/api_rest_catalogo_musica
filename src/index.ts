import express from "express";
import albumRoutes from "./routes/albumes.js";
import cancionRoutes from "./routes/canciones.js";
import "dotenv/config";

const PORT = Number(process.env.PORT) || 3001;

const app = express();

app.use(express.json());

app.get("/", (req, res) => {
  res.json({ success: true, message: "Servidor activo" });
});

app.use("/albumes", albumRoutes);
app.use("/canciones", cancionRoutes);

app.listen(PORT, () => {
  console.log(`// (≧▽≦) ♡ SERVIDOR ACTIVO EN EL PUERTO: ${PORT} ♡...`);
});
