import { type Request, type Response } from "express";
import prisma from "../database/prisma.js";

const RES = {
  ok: (data: unknown, message = "Lectura exitosa") => ({
    success: true,
    message,
    data,
  }),
  err: (error: string, message: string) => ({ success: false, error, message }),
};

const parseId = (raw: unknown): number | null => {
  if (typeof raw !== "string") return null;
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const leerTexto = (raw: unknown): string | null =>
  typeof raw === "string" && raw.trim() ? raw.trim() : null;

const leerEntero = (raw: unknown): number | null => {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const n = Number(raw);
  return Number.isInteger(n) ? n : null;
};

const leerEnteroPositivo = (raw: unknown): number | null => {
  if (typeof raw === "number") {
    return Number.isInteger(raw) && raw > 0 ? raw : null;
  }
  const n = leerEntero(raw);
  return n !== null && n > 0 ? n : null;
};

const DURACION_MAXIMA_SEGUNDOS = 86400;

const esErrorDuplicadoPrisma = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as { code?: unknown }).code === "P2002";

const CAMPOS_ORDEN = new Set(["id", "titulo", "duracion", "albumId"]);

//  ∧,,∧
// ( •̀ᴗ•́)  Buscando canciones...
// > ♡<

export const obtenerCanciones = async (req: Request, res: Response) => {
  const { titulo, duracionMin, duracionMax, albumId, buscar, incluirAlbum } =
    req.query;

  const where: Record<string, unknown> = {};

  const fTitulo = leerTexto(titulo);
  if (fTitulo) {
    where.titulo = { contains: fTitulo, mode: "insensitive" };
  }

  const fBuscar = leerTexto(buscar);
  if (fBuscar) {
    where.OR = [
      { titulo: { contains: fBuscar, mode: "insensitive" } },
      { album: { titulo: { contains: fBuscar, mode: "insensitive" } } },
      { album: { artista: { contains: fBuscar, mode: "insensitive" } } },
    ];
  }

  const fAlbumId = leerEnteroPositivo(albumId);
  if (fAlbumId !== null) {
    where.albumId = fAlbumId;
  }

  const minDuracion = leerEnteroPositivo(duracionMin);
  const maxDuracion = leerEnteroPositivo(duracionMax);

  if (minDuracion !== null || maxDuracion !== null) {
    where.duracion = {
      ...(minDuracion !== null ? { gte: minDuracion } : {}),
      ...(maxDuracion !== null ? { lte: maxDuracion } : {}),
    };
  }

  const pagina = Math.max(leerEntero(req.query.pagina) ?? 1, 1);
  const limite = Math.min(Math.max(leerEntero(req.query.limite) ?? 10, 1), 100);
  const skip = (pagina - 1) * limite;

  const campoOrden =
    typeof req.query.orden === "string" && CAMPOS_ORDEN.has(req.query.orden)
      ? req.query.orden
      : "id";
  const direccion: "asc" | "desc" = req.query.dir === "desc" ? "desc" : "asc";

  const consulta = {
    where,
    orderBy: { [campoOrden]: direccion },
    skip,
    take: limite,
    ...(incluirAlbum === "true" ? { include: { album: true } } : {}),
  };

  try {
    const [canciones, total] = await Promise.all([
      prisma.cancion.findMany(consulta),
      prisma.cancion.count({ where }),
    ]);

    return res.status(200).json(
      RES.ok({
        items: canciones,
        paginacion: {
          total,
          pagina,
          limite,
          totalPaginas: Math.ceil(total / limite),
        },
      }),
    );
  } catch (error) {
    console.error("obtenerCanciones:", error);
    return res
      .status(500)
      .json(RES.err("INTERNAL_ERROR", "Ocurrió un error inesperado."));
  }
};

export const obtenerCancion = async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json(RES.err("BAD_REQUEST", "El ID no es válido."));
  }

  try {
    const cancion = await prisma.cancion.findUnique({ where: { id } });
    if (!cancion) {
      return res
        .status(404)
        .json(RES.err("NOT_FOUND", "El recurso no existe."));
    }

    return res.status(200).json(RES.ok(cancion));
  } catch (error) {
    console.error("obtenerCancion:", error);
    return res
      .status(500)
      .json(RES.err("INTERNAL_ERROR", "Ocurrió un error inesperado."));
  }
};

//  ∧,,∧
// (≧▽≦) ♡ ¡A crear canción!
// /| |\

export const crearCancion = async (req: Request, res: Response) => {
  const body =
    req.body && typeof req.body === "object"
      ? (req.body as Record<string, unknown>)
      : null;

  if (!body) {
    return res
      .status(400)
      .json(RES.err("BAD_REQUEST", "El cuerpo de la petición no es válido."));
  }

  const titulo = leerTexto(body.titulo);
  const duracion = leerEnteroPositivo(body.duracion);
  const albumId = leerEnteroPositivo(body.albumId);

  if (!titulo || duracion === null || albumId === null) {
    return res
      .status(400)
      .json(
        RES.err(
          "BAD_REQUEST",
          "Los campos 'titulo', 'duracion' (entero positivo en segundos) y 'albumId' son obligatorios.",
        ),
      );
  }

  if (duracion > DURACION_MAXIMA_SEGUNDOS) {
    return res
      .status(400)
      .json(
        RES.err(
          "BAD_REQUEST",
          `La duración no puede superar los ${DURACION_MAXIMA_SEGUNDOS} segundos.`,
        ),
      );
  }

  try {
    const albumExiste = await prisma.album.findUnique({
      where: { id: albumId },
      select: { id: true },
    });

    if (!albumExiste) {
      return res
        .status(404)
        .json(
          RES.err("NOT_FOUND", "El álbum indicado en 'albumId' no existe."),
        );
    }

    const cancionDuplicada = await prisma.cancion.findFirst({
      where: {
        albumId,
        duracion,
        titulo: { equals: titulo, mode: "insensitive" },
      },
    });

    if (cancionDuplicada) {
      return res
        .status(409)
        .json(
          RES.err(
            "CONFLICT",
            "Ya existe una canción con ese título y duración en este álbum.",
          ),
        );
    }

    const nuevaCancion = await prisma.cancion.create({
      data: {
        titulo,
        duracion,
        albumId,
      },
    });

    return res
      .status(201)
      .json(RES.ok(nuevaCancion, "Canción creada exitosamente"));
  } catch (error) {
    if (esErrorDuplicadoPrisma(error)) {
      return res
        .status(409)
        .json(
          RES.err(
            "CONFLICT",
            "Ya existe una canción con ese título y duración en este álbum.",
          ),
        );
    }

    console.error("crearCancion:", error);
    return res
      .status(500)
      .json(RES.err("INTERNAL_ERROR", "Ocurrió un error inesperado."));
  }
};

//  ∧,,∧
// (ง•̀_•́)ง ¡Editando canción! Actualizar...
// /|  |\

export const actualizarCancion = async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json(RES.err("BAD_REQUEST", "El ID no es válido."));
  }

  const body =
    req.body && typeof req.body === "object"
      ? (req.body as Record<string, unknown>)
      : null;

  if (!body) {
    return res
      .status(400)
      .json(RES.err("BAD_REQUEST", "El cuerpo de la petición no es válido."));
  }

  const data: { titulo?: string; duracion?: number; albumId?: number } = {};

  if ("titulo" in body) {
    const titulo = leerTexto(body.titulo);
    if (!titulo) {
      return res
        .status(400)
        .json(RES.err("BAD_REQUEST", "El campo 'titulo' no puede estar vacío."));
    }
    data.titulo = titulo;
  }

  if ("duracion" in body) {
    const duracion = leerEnteroPositivo(body.duracion);
    if (duracion === null || duracion > DURACION_MAXIMA_SEGUNDOS) {
      return res
        .status(400)
        .json(
          RES.err(
            "BAD_REQUEST",
            `El campo 'duracion' debe ser un entero positivo entre 1 y ${DURACION_MAXIMA_SEGUNDOS} segundos.`,
          ),
        );
    }
    data.duracion = duracion;
  }

  if ("albumId" in body) {
    const albumId = leerEnteroPositivo(body.albumId);
    if (albumId === null) {
      return res
        .status(400)
        .json(
          RES.err("BAD_REQUEST", "El campo 'albumId' debe ser un entero positivo."),
        );
    }
    data.albumId = albumId;
  }

  if (Object.keys(data).length === 0) {
    return res
      .status(400)
      .json(
        RES.err(
          "BAD_REQUEST",
          "Debes enviar al menos un campo válido para actualizar ('titulo', 'duracion' o 'albumId').",
        ),
      );
  }

  try {
    const cancionActual = await prisma.cancion.findUnique({ where: { id } });
    if (!cancionActual) {
      return res
        .status(404)
        .json(RES.err("NOT_FOUND", "El recurso no existe."));
    }

    const albumIdFinal = data.albumId ?? cancionActual.albumId;
    if (data.albumId !== undefined) {
      const albumExiste = await prisma.album.findUnique({
        where: { id: data.albumId },
        select: { id: true },
      });
      if (!albumExiste) {
        return res
          .status(404)
          .json(
            RES.err("NOT_FOUND", "El álbum indicado en 'albumId' no existe."),
          );
      }
    }

    const tituloFinal = data.titulo ?? cancionActual.titulo;
    const duracionFinal = data.duracion ?? cancionActual.duracion;

    const duplicada = await prisma.cancion.findFirst({
      where: {
        id: { not: id },
        albumId: albumIdFinal,
        duracion: duracionFinal,
        titulo: { equals: tituloFinal, mode: "insensitive" },
      },
    });

    if (duplicada) {
      return res
        .status(409)
        .json(
          RES.err(
            "CONFLICT",
            "Ya existe otra canción con ese título y duración en este álbum.",
          ),
        );
    }

    const cancionActualizada = await prisma.cancion.update({
      where: { id },
      data,
    });

    return res
      .status(200)
      .json(RES.ok(cancionActualizada, "Canción actualizada exitosamente"));
  } catch (error) {
    if (esErrorDuplicadoPrisma(error)) {
      return res
        .status(409)
        .json(
          RES.err(
            "CONFLICT",
            "Ya existe otra canción con ese título y duración en este álbum.",
          ),
        );
    }

    console.error("actualizarCancion:", error);
    return res
      .status(500)
      .json(RES.err("INTERNAL_ERROR", "Ocurrió un error inesperado."));
  }
};

//  ∧,,∧
// (╥﹏╥) Quitando canción... Eliminar
// > ^ <

export const eliminarCancion = async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json(RES.err("BAD_REQUEST", "El ID no es válido."));
  }

  try {
    const cancionEliminada = await prisma.cancion.delete({ where: { id } });
    return res
      .status(200)
      .json(RES.ok(cancionEliminada, "Canción eliminada exitosamente"));
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === "P2025"
    ) {
      return res
        .status(404)
        .json(RES.err("NOT_FOUND", "El recurso no existe."));
    }

    console.error("eliminarCancion:", error);
    return res
      .status(500)
      .json(RES.err("INTERNAL_ERROR", "Ocurrió un error inesperado."));
  }
};
