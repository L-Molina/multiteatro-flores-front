import { formatearDni } from "../utils/validacion";
import { OBRAS_INICIALES, SALAS_INICIALES } from "../data/catalogo";
import { ROLES } from "../context/auth-context";

const metaObra = (id) =>
  OBRAS_INICIALES.find((obra) => obra.id === Number(id)) || null;
const metaSala = (id) =>
  SALAS_INICIALES.find((sala) => sala.id === Number(id)) || null;

const normalizarTitulo = (titulo) =>
  String(titulo || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");

const metaObraPorTitulo = (titulo) => {
  const buscado = normalizarTitulo(titulo);
  if (!buscado) return null;
  return (
    OBRAS_INICIALES.find(
      (obra) => normalizarTitulo(obra.titulo) === buscado
    ) || null
  );
};

/* Imagen real de la obra. La fuente principal es el backend (imagenUrl /
   aficheUrl); el catalogo local queda solo como fallback para bases viejas
   que todavia no corrieron la migracion 2.1. Si no hay ningun dato, se usa un
   placeholder neutro para no mostrar el afiche de otra obra. */
const PLACEHOLDER_OBRA = "/assets/obras/placeholder.svg";

const imagenObra = (id, titulo) => {
  const meta = metaObra(id) || metaObraPorTitulo(titulo);
  return meta?.img || meta?.afiche || PLACEHOLDER_OBRA;
};

const imagenDesdeBackend = (obra) =>
  obra?.imagenUrl || obra?.imagen_url || null;

const aficheDesdeBackend = (obra) =>
  obra?.aficheUrl || obra?.afiche_url || null;

const GENERO_POR_TIPO = {
  TEATRAL: "Teatro • Comedia",
  STAND_UP: "Stand-Up",
  CONCIERTO: "Concierto • Pop Rock",
};

export function generoDesdeTipo(tipo) {
  return GENERO_POR_TIPO[tipo] || "Teatro • Comedia";
}

export function categoriaDesdeGenero(genero = "") {
  const value = genero.toLowerCase();
  if (value.includes("stand")) return "standup";
  if (
    value.includes("concierto") ||
    value.includes("música") ||
    value.includes("musica")
  ) {
    return "conciertos";
  }
  return "teatro";
}

export function tipoDesdeGenero(genero = "") {
  const categoria = categoriaDesdeGenero(genero);
  if (categoria === "standup") return "STAND_UP";
  if (categoria === "conciertos") return "CONCIERTO";
  return "TEATRAL";
}

export function mapRol(rol) {
  if (rol === "SUPERADMIN") return ROLES.SUPERADMIN;
  if (rol === "ADMIN") return ROLES.DUENO;
  return ROLES.USUARIO;
}

export function mapUsuario(usuario, extra = {}) {
  if (!usuario) return null;
  return {
    id: usuario.id,
    nombre: usuario.nombre,
    email: usuario.email,
    rol: mapRol(usuario.rol),
    dni: formatearDni(extra.dni || usuario.dni || ''),
    tel: extra.tel || "",
    localidad: extra.localidad || "",
    teatroId: extra.teatroId ?? null,
    teatroNombre: extra.teatroNombre ?? null,
    since: new Date().toISOString(),
  };
}

export function mapObra(obra) {
  if (!obra) return null;
  const meta = metaObra(obra.id) || {};
  const tipo = obra.tipo || meta.tipo || "TEATRAL";
  const precio = Number(obra.precio ?? meta.precio ?? 0);
  const genero = obra.genero || meta.genero || generoDesdeTipo(tipo);
  const img = imagenDesdeBackend(obra) || imagenObra(obra.id, obra.titulo);
  const afiche =
    aficheDesdeBackend(obra) || meta.afiche || img;
  const publicada =
    obra.publicada != null ? Boolean(obra.publicada) : meta.publicada !== false;
  const preventa =
    obra.preventa != null ? Boolean(obra.preventa) : meta.preventa !== false;
  const imagenPropia = Boolean(
    imagenDesdeBackend(obra) || aficheDesdeBackend(obra) || meta.img || meta.afiche
  );
  return {
    id: Number(obra.id),
    titulo: obra.titulo,
    tipo,
    genero,
    categoria: categoriaDesdeGenero(genero),
    clasificacion: obra.clasificacion || meta.clasificacion || "ATP",
    duracion: Number(obra.duracionMinutos ?? meta.duracion) || 90,
    elenco: obra.elenco || meta.elenco || "Compañía independiente",
    sinopsis: obra.descripcion || meta.sinopsis || "Sinopsis a confirmar.",
    img,
    afiche,
    imagenPropia,
    precio,
    vip: precio > 0 ? Math.round(precio * 1.3) : Number(meta.vip) || 0,
    destacada: Boolean(meta.destacada),
    publicada,
    preventa,
    layout: obra.layout || meta.layout || "Platea central",
    schedule: meta.schedule || "Función a confirmar",
  };
}

export function mapTeatro(teatro) {
  if (!teatro) return null;
  const sala = SALAS_INICIALES.find(
    (item) => item.teatroId === Number(teatro.id)
  );
  return {
    id: Number(teatro.id),
    nombre: teatro.nombre,
    direccion: teatro.direccion || "",
    localidad: sala?.localidad || "",
    adminId: teatro.admin?.id ?? null,
  };
}

/* filas/columnas/vipFilas/layout vienen de la tabla sala. Para bases viejas
   sin migrar quedan los valores derivados de las butacas y, como ultimo
   recurso, el catalogo local de migracion. */
export function mapSala(sala, butacasDeSala = []) {
  if (!sala) return null;
  const meta = metaSala(sala.id) || {};
  const teatro = sala.teatro || {};
  const filas = [
    ...new Set(butacasDeSala.map((butaca) => butaca.fila).filter(Boolean)),
  ].sort();
  const columnas = butacasDeSala.reduce(
    (max, butaca) => Math.max(max, Number(butaca.numero) || 0),
    0
  );
  const vipPorFila = new Map();
  butacasDeSala.forEach((butaca) => {
    const esVip = String(butaca.tipoAsiento?.nombre || "")
      .toLowerCase()
      .includes("vip");
    vipPorFila.set(
      butaca.fila,
      (vipPorFila.get(butaca.fila) || 0) + (esVip ? 1 : 0)
    );
  });
  const vipFilasDerivadas = filas.filter(
    (fila) => (vipPorFila.get(fila) || 0) > 0
  ).length;

  const filasBackend = Number(sala.filas) || 0;
  const columnasBackend = Number(sala.columnas) || 0;
  const vipFilasBackend =
    sala.vipFilas != null
      ? Number(sala.vipFilas)
      : sala.vip_filas != null
      ? Number(sala.vip_filas)
      : null;
  const filasFinal = filasBackend || filas.length || Number(meta.filas) || 5;
  const columnasFinal =
    columnasBackend || columnas || Number(meta.columnas) || 5;
  const vipFilasFinal =
    vipFilasBackend != null
      ? vipFilasBackend
      : butacasDeSala.length
      ? vipFilasDerivadas
      : Number(meta.vipFilas) || 0;

  return {
    id: Number(sala.id),
    nombre: sala.nombre,
    capacidad:
      Number(sala.capacidad) ||
      butacasDeSala.length ||
      filasFinal * columnasFinal,
    teatroId: Number(teatro.id ?? meta.teatroId),
    teatro: teatro.nombre || meta.teatro || "Teatro",
    direccion: teatro.direccion || meta.direccion || "",
    localidad: meta.localidad || "",
    filas: filasFinal,
    columnas: columnasFinal,
    vipFilas: vipFilasFinal,
    layout: sala.layout || meta.layout || "Platea central",
  };
}

export function estadoFuncion(fechaHora, duracionMinutos = 120) {
  if (!fechaHora) return "En Venta";
  const inicio = new Date(fechaHora);
  if (Number.isNaN(inicio.getTime())) return "En Venta";
  const ahora = new Date();
  if (ahora < inicio) return "En Venta";
  const fin = new Date(
    inicio.getTime() + Number(duracionMinutos || 120) * 60000
  );
  return ahora <= fin ? "En Curso" : "Finalizada";
}

function partirFechaHora(fechaHora) {
  if (!fechaHora) return { fecha: "", hora: "" };
  const [fecha, resto = ""] = String(fechaHora).split("T");
  return { fecha, hora: resto.slice(0, 5) };
}

export function mapFuncion(funcion) {
  if (!funcion) return null;
  const { fecha, hora } = partirFechaHora(funcion.fechaHora);
  const obra = funcion.obra || {};
  const sala = funcion.sala || {};
  return {
    id: Number(funcion.id),
    obraId: Number(obra.id),
    salaId: Number(sala.id),
    fecha,
    hora,
    fechaHora: funcion.fechaHora,
    estado: estadoFuncion(funcion.fechaHora, obra.duracionMinutos),
    enCurso:
      estadoFuncion(funcion.fechaHora, obra.duracionMinutos) === "En Curso",
    duracion: Number(obra.duracionMinutos) || 90,
    precio: Number(funcion.precio) || 0,
  };
}

export function esFuncionFutura(funcion) {
  return funcion?.estado !== "Finalizada";
}

export function mapAsiento(asiento) {
  const tipo = String(asiento.tipoAsiento || "")
    .toLowerCase()
    .includes("vip")
    ? "vip"
    : "estandar";
  return {
    id: `${asiento.fila}-${asiento.numero}`,
    backendId: Number(asiento.id),
    fila: asiento.fila,
    numero: Number(asiento.numero),
    tipo,
    estado: asiento.ocupado ? "ocupado" : "disponible",
    precio: Number(asiento.precio) || 0,
  };
}

export function mapCompra(compra, entradasRaw = []) {
  if (!compra) return null;

  const embedded = Array.isArray(compra.entradas) ? compra.entradas : null;
  const propias = (
    embedded ??
    (Array.isArray(entradasRaw)
      ? entradasRaw.filter(
          (entrada) => Number(entrada.compra?.id) === Number(compra.id)
        )
      : [])
  ).slice();
  propias.sort(
    (a, b) => Number(a.asiento?.id || 0) - Number(b.asiento?.id || 0)
  );

  const primera = propias[0] || null;
  const funcion = primera?.funcion || {};
  const obra = funcion.obra || {};
  const sala = funcion.sala || {};
  const teatro = sala.teatro || {};
  const obraId = Number(obra.id || compra.obraId || 0) || 0;
  const obraTitulo = obra.titulo || compra.obraTitulo || "Compra";
  const meta = metaObra(obraId) || metaObraPorTitulo(obraTitulo) || {};
  const salaId = Number(sala.id || compra.salaId || 0) || 0;
  const metaDeSala = metaSala(salaId) || {};

  const tipo = String(primera?.asiento?.tipoAsiento?.nombre || compra.tipo || "")
    .toLowerCase()
    .includes("vip")
    ? "vip"
    : "estandar";

  const butacasDesdeEntradas = propias.map(
    (entrada) =>
      `${entrada.asiento?.fila || ""}-${entrada.asiento?.numero || ""}`
  );
  const butacas = Array.isArray(compra.butacas) && compra.butacas.length
    ? compra.butacas
    : butacasDesdeEntradas;

  const fechaHora = funcion.fechaHora || compra.funcionFechaHora || null;
  const { fecha, hora } = partirFechaHora(fechaHora);
  const total = Number(compra.total ?? compra.montoTotal ?? 0);
  const subtotalEntradas = propias.reduce(
    (acc, entrada) => acc + Number(entrada.precioPagado || 0),
    0
  );
  const todasCanceladas =
    propias.length > 0 &&
    propias.every((entrada) => entrada.estado === "CANCELADA");
  const estado =
    compra.estado === "CANCELADA" || todasCanceladas
      ? "Cancelada"
      : propias.some((entrada) => entrada.estado === "USADA")
      ? "Usada"
      : compra.estado === "CONFIRMADA"
      ? "Confirmada"
      : compra.estado || "Confirmada";

  const dniCrudo = compra.titularDni || "";
  const dniMostrado = /^\d+$/.test(dniCrudo)
    ? formatearDni(dniCrudo)
    : dniCrudo;

  const entradas = propias.map((entrada) => ({
    ...entrada,
    codigo:
      entrada.codigo ||
      entrada.code ||
      entrada.ticket?.codigo ||
      compra.codigo ||
      "",
  }));
  const tickets = Array.isArray(compra.tickets) ? compra.tickets : [];
  const codigoCompra =
    compra.codigo ||
    entradas[0]?.codigo ||
    tickets[0]?.codigo ||
    compra.code ||
    "";

  const cantidadEntradas =
    Number(compra.cantidadEntradas) || entradas.length || butacas.length || 0;
  const unitPrice = propias.length
    ? Number(primera?.precioPagado || 0)
    : cantidadEntradas
    ? total / cantidadEntradas
    : 0;

  return {
    id: Number(compra.id),
    codigo: codigoCompra,
    creada: compra.fecha,
    estado,
    estadoBackend: compra.estado,
    obraId,
    obraTitulo,
    obraImg:
      imagenDesdeBackend(obra) || imagenObra(obraId, obraTitulo),
    genero: obra.genero || meta.genero || generoDesdeTipo(obra.tipo),
    salaId,
    teatro: teatro.nombre || compra.teatroNombre || compra.teatro || "Teatro",
    salaNombre: sala.nombre || compra.salaNombre || "Sala",
    direccion: teatro.direccion || compra.direccion || "",
    localidad: metaDeSala.localidad || compra.localidad || "",
    funcionId: Number(funcion.id || compra.funcionId || 0) || 0,
    fechaFuncion: fecha,
    horaFuncion: hora,
    duracion: Number(obra.duracionMinutos) || meta.duracion || 90,
    tipo,
    tipoLabel: tipo === "vip" ? "VIP" : "Estándar",
    unitPrice,
    butacas,
    cantidadEntradas,
    titular: {
      nombre: compra.titularNombre || compra.usuario?.nombre || "",
      dni: dniMostrado,
      email: compra.titularEmail || compra.usuario?.email || "",
      tel: compra.titularTelefono || "",
      localidad: compra.titularLocalidad || "",
    },
    pago: compra.metodoPago || "tarjeta",
    pagoLabel: compra.pagoLabel || "Pago online",
    comprobante: compra.comprobanteUrl
      ? {
          name: compra.comprobanteNombre || "Comprobante",
          url: compra.comprobanteUrl,
        }
      : compra.comprobante || null,
    subtotal: subtotalEntradas || total,
    servicio: 0,
    descuento: 0,
    total,
    email: compra.usuario?.email || compra.titularEmail || "",
    usuarioEmail: compra.usuario?.email || compra.titularEmail || "",
    entradas,
    tickets,
  };
}
