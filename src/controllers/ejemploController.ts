// ============================================================
// CONTROLADOR DE EJEMPLO (generico, reemplazable)
// Patron por entidad: un archivo de controlador con sus 4 operaciones CRUD.
// Al crear tu entidad real, copia este archivo y cambia:
//   - "ejemplo" por el nombre de tu modelo en minuscula (prisma.ejemplo)
//   - los campos (nombre) por los tuyos
// ============================================================
import { type Request, type Response } from "express";
import prisma from "../database/prisma.js";

export const obtenerEjemplos = async (req: Request, res: Response) => {
  try {
    const ejemplos = await prisma.ejemplo.findMany({ orderBy: { id: "asc" } });
    res.json(ejemplos);
  } catch (error) {
    res.status(500).json({ error: "Error al obtener los ejemplos." });
  }
};

export const obtenerEjemploPorId = async (req: Request, res: Response) => {
  try {
    const ejemplo = await prisma.ejemplo.findUnique({
      where: { id: Number(req.params.id) },
    });
    if (!ejemplo) {
      return res.status(404).json({ error: "Ejemplo no encontrado." });
    }
    res.json(ejemplo);
  } catch (error) {
    res.status(500).json({ error: "Error al obtener el ejemplo." });
  }
};

export const crearEjemplo = async (req: Request, res: Response) => {
  const { nombre } = req.body;
  try {
    const nuevoEjemplo = await prisma.ejemplo.create({ data: { nombre } });
    res.status(201).json(nuevoEjemplo);
  } catch (error) {
    res.status(500).json({ error: "Error al crear el ejemplo." });
  }
};

export const actualizarEjemplo = async (req: Request, res: Response) => {
  const { id } = req.params;
  const { nombre } = req.body;
  try {
    const ejemploActualizado = await prisma.ejemplo.update({
      where: { id: Number(id) },
      data: { nombre },
    });
    res.json(ejemploActualizado);
  } catch (error) {
    res.status(404).json({ error: "Ejemplo no encontrado." });
  }
};

export const eliminarEjemplo = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    await prisma.ejemplo.delete({ where: { id: Number(id) } });
    res.json({ exito: "Ejemplo eliminado." });
  } catch (error) {
    res.status(404).json({ error: "Ejemplo no encontrado." });
  }
};
