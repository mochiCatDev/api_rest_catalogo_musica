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

const ANIO_MINIMO_MUSICA = 1900;

const esErrorDuplicadoPrisma = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as { code?: unknown }).code === "P2002";

const CAMPOS_ORDEN = new Set(["id", "titulo", "artista", "anio"]);

//  ∧,,∧
// ( •̀ᴗ•́)  Buscando... ¡Obtener!
// > ♡<

export const obtenerAlbumes = async (req: Request, res: Response) => {
  const { titulo, artista, anio, anioMin, anioMax, buscar, incluirCanciones } =
    req.query;

  const where: Record<string, unknown> = {};

  const fTitulo = leerTexto(titulo);
  if (fTitulo) {
    where.titulo = { contains: fTitulo, mode: "insensitive" };
  }

  const fArtista = leerTexto(artista);
  if (fArtista) {
    where.artista = { contains: fArtista, mode: "insensitive" };
  }

  const fBuscar = leerTexto(buscar);
  if (fBuscar) {
    where.OR = [
      { titulo: { contains: fBuscar, mode: "insensitive" } },
      { artista: { contains: fBuscar, mode: "insensitive" } },
    ];
  }

  const fAnio = leerEntero(anio);
  const minAnio = leerEntero(anioMin);
  const maxAnio = leerEntero(anioMax);

  if (fAnio !== null) {
    where.anio = fAnio;
  } else if (minAnio !== null || maxAnio !== null) {
    where.anio = {
      ...(minAnio !== null ? { gte: minAnio } : {}),
      ...(maxAnio !== null ? { lte: maxAnio } : {}),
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

  // ฅ^•ﻌ•^ฅ Solo añadimos `include` si se pide explícitamente (exactOptionalPropertyTypes)
  const consulta = {
    where,
    orderBy: { [campoOrden]: direccion },
    skip,
    take: limite,
    ...(incluirCanciones === "true" ? { include: { canciones: true } } : {}),
  };

  try {
    // Sin filtros ni paginación: arreglo de álbumes directamente
    if (Object.keys(req.query).length === 0) {
      const albumes = await prisma.album.findMany({
        orderBy: { id: "asc" },
      });
      return res.status(200).json(albumes);
    }

    const [albumes, total] = await Promise.all([
      prisma.album.findMany(consulta),
      prisma.album.count({ where }),
    ]);

    return res.status(200).json(
      RES.ok({
        items: albumes,
        paginacion: {
          total,
          pagina,
          limite,
          totalPaginas: Math.ceil(total / limite),
        },
      }),
    );
  } catch (error) {
    console.error("obtenerAlbumes:", error);
    return res
      .status(500)
      .json(RES.err("INTERNAL_ERROR", "Ocurrió un error inesperado."));
  }
};

export const obtenerAlbum = async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id)
    return res.status(400).json(RES.err("BAD_REQUEST", "El ID no es válido."));

  try {
    const album = await prisma.album.findUnique({ where: { id } });
    if (!album)
      return res
        .status(404)
        .json(RES.err("NOT_FOUND", "El recurso no existe."));

    return res.status(200).json(RES.ok(album));
  } catch (error) {
    console.error("obtenerAlbum:", error);
    return res
      .status(500)
      .json(RES.err("INTERNAL_ERROR", "Ocurrió un error inesperado."));
  }
};

//  ∧,,∧
// (≧▽≦) ♡ ¡Bienvenido! Crear...
// /| |\

export const crearAlbum = async (req: Request, res: Response) => {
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
  const artista = leerTexto(body.artista);

  const anio =
    typeof body.anio === "number" && Number.isInteger(body.anio)
      ? body.anio
      : leerEntero(body.anio);

  if (!titulo || !artista || anio === null) {
    return res
      .status(400)
      .json(
        RES.err(
          "BAD_REQUEST",
          "Los campos 'titulo', 'artista' y 'anio' (entero) son obligatorios.",
        ),
      );
  }

  const anioMaximo = new Date().getFullYear();
  if (anio < ANIO_MINIMO_MUSICA || anio > anioMaximo) {
    return res
      .status(400)
      .json(
        RES.err(
          "BAD_REQUEST",
          `El año debe estar entre ${ANIO_MINIMO_MUSICA} y ${anioMaximo}.`,
        ),
      );
  }

  try {
    const albumExistente = await prisma.album.findFirst({
      where: {
        titulo: { equals: titulo, mode: "insensitive" },
        artista: { equals: artista, mode: "insensitive" },
        anio,
      },
    });

    if (albumExistente) {
      return res
        .status(409)
        .json(
          RES.err(
            "CONFLICT",
            "Ya existe un álbum con ese título, artista y año.",
          ),
        );
    }

    const nuevoAlbum = await prisma.album.create({
      data: {
        titulo,
        artista,
        anio,
      },
    });

    return res
      .status(201)
      .json(RES.ok(nuevoAlbum, "Álbum creado exitosamente"));
  } catch (error) {
    if (esErrorDuplicadoPrisma(error)) {
      return res
        .status(409)
        .json(
          RES.err(
            "CONFLICT",
            "Ya existe un álbum con ese título, artista y año.",
          ),
        );
    }

    console.error("crearAlbum:", error);
    return res
      .status(500)
      .json(RES.err("INTERNAL_ERROR", "Ocurrió un error inesperado."));
  }
};

//  ∧,,∧
// (ง•̀_•́)ง ¡Editando la ficha del álbum! Actualizar...
// /|  |\

export const actualizarAlbum = async (req: Request, res: Response) => {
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

  const data: { titulo?: string; artista?: string; anio?: number } = {};

  if ("titulo" in body) {
    const titulo = leerTexto(body.titulo);
    if (!titulo) {
      return res
        .status(400)
        .json(
          RES.err("BAD_REQUEST", "El campo 'titulo' no puede estar vacío."),
        );
    }
    data.titulo = titulo;
  }

  if ("artista" in body) {
    const artista = leerTexto(body.artista);
    if (!artista) {
      return res
        .status(400)
        .json(
          RES.err("BAD_REQUEST", "El campo 'artista' no puede estar vacío."),
        );
    }
    data.artista = artista;
  }

  if ("anio" in body) {
    const anio =
      typeof body.anio === "number" && Number.isInteger(body.anio)
        ? body.anio
        : leerEntero(body.anio);
    const anioMaximo = new Date().getFullYear();

    if (anio === null || anio < ANIO_MINIMO_MUSICA || anio > anioMaximo) {
      return res
        .status(400)
        .json(
          RES.err(
            "BAD_REQUEST",
            `El campo 'anio' debe ser un entero entre ${ANIO_MINIMO_MUSICA} y ${anioMaximo}.`,
          ),
        );
    }
    data.anio = anio;
  }

  if (Object.keys(data).length === 0) {
    return res
      .status(400)
      .json(
        RES.err(
          "BAD_REQUEST",
          "Debes enviar al menos un campo válido para actualizar ('titulo', 'artista' o 'anio').",
        ),
      );
  }

  try {
    const albumActual = await prisma.album.findUnique({ where: { id } });
    if (!albumActual) {
      return res
        .status(404)
        .json(RES.err("NOT_FOUND", "El recurso no existe."));
    }

    const tituloFinal = data.titulo ?? albumActual.titulo;
    const artistaFinal = data.artista ?? albumActual.artista;
    const anioFinal = data.anio ?? albumActual.anio;

    const duplicado = await prisma.album.findFirst({
      where: {
        id: { not: id },
        titulo: { equals: tituloFinal, mode: "insensitive" },
        artista: { equals: artistaFinal, mode: "insensitive" },
        anio: anioFinal,
      },
    });

    if (duplicado) {
      return res
        .status(409)
        .json(
          RES.err(
            "CONFLICT",
            "Ya existe otro álbum con ese título, artista y año.",
          ),
        );
    }

    const albumActualizado = await prisma.album.update({
      where: { id },
      data,
    });

    return res
      .status(200)
      .json(RES.ok(albumActualizado, "Álbum actualizado exitosamente"));
  } catch (error) {
    if (esErrorDuplicadoPrisma(error)) {
      return res
        .status(409)
        .json(
          RES.err(
            "CONFLICT",
            "Ya existe otro álbum con ese título, artista y año.",
          ),
        );
    }

    console.error("actualizarAlbum:", error);
    return res
      .status(500)
      .json(RES.err("INTERNAL_ERROR", "Ocurrió un error inesperado."));
  }
};

//  ∧,,∧
// (╥﹏╥) Quitando el álbum del estante... Eliminar
// > ^ <

export const eliminarAlbum = async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json(RES.err("BAD_REQUEST", "El ID no es válido."));
  }

  try {
    const albumEliminado = await prisma.album.delete({
      where: { id },
      include: {
        _count: {
          select: { canciones: true },
        },
      },
    });

    return res.status(200).json(
      RES.ok(
        {
          album: albumEliminado,
          cancionesEliminadas: albumEliminado._count.canciones,
        },
        "Álbum y canciones asociadas eliminados exitosamente",
      ),
    );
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

    console.error("eliminarAlbum:", error);
    return res
      .status(500)
      .json(RES.err("INTERNAL_ERROR", "Ocurrió un error inesperado."));
  }
};
