import { Router } from "express";
import {
  obtenerAlbumes,
  obtenerAlbum,
  crearAlbum,
  actualizarAlbum,
  eliminarAlbum,
} from "../controllers/album.controller.js";
import { obtenerCanciones } from "../controllers/cancion.controller.js";

const router = Router();

router.get("/:id/canciones", (req, res) => {
  req.query.albumId = req.params.id;
  obtenerCanciones(req, res);
});

router.get("/", obtenerAlbumes);
router.get("/:id", obtenerAlbum);
router.post("/", crearAlbum);
router.put("/:id", actualizarAlbum);
router.patch("/:id", actualizarAlbum);
router.delete("/:id", eliminarAlbum);

export default router;
