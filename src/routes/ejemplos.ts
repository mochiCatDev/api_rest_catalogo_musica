// ============================================================
// RUTAS DE EJEMPLO (generico, reemplazable)
// Patron por entidad: un archivo de rutas que conecta la URL
// con las funciones del controlador.
// ============================================================
import { Router } from "express";
import {
  obtenerEjemplos,
  obtenerEjemploPorId,
  crearEjemplo,
  actualizarEjemplo,
  eliminarEjemplo,
} from "../controllers/ejemploController.js";

const router = Router();

router.get("/", obtenerEjemplos);
router.get("/:id", obtenerEjemploPorId);
router.post("/", crearEjemplo);
router.put("/:id", actualizarEjemplo);
router.delete("/:id", eliminarEjemplo);

export default router;
