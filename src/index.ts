// ============================================================
// PUNTO DE ENTRADA DEL SERVIDOR
// Para agregar una entidad nueva: crea su ruta e importala aqui.
// ============================================================
import express from "express";
import ejemplosRouter from "./routes/ejemplos.js";

const app = express();
const PORT = process.env.PORT ?? 3000;

app.use(express.json());

// Ruta de salud: sirve para comprobar que el servidor arranco.
app.get("/", (req, res) => {
  res.json({ ok: true, mensaje: "Servidor activo." });
});

// Rutas de la API (una por entidad)
app.use("/ejemplos", ejemplosRouter);

app.listen(PORT, () => {
  console.log(`Servidor activo en el puerto: ${PORT}`);
});
