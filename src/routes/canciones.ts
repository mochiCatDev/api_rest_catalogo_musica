import { Router } from "express";
import {
  obtenerCanciones,
  obtenerCancion,
  crearCancion,
  actualizarCancion,
  eliminarCancion,
} from "../controllers/cancion.controller.js";

const router = Router();

router.get("/", obtenerCanciones);
router.get("/:id", obtenerCancion);
router.post("/", crearCancion);
router.put("/:id", actualizarCancion);
router.patch("/:id", actualizarCancion);
router.delete("/:id", eliminarCancion);

export default router;
