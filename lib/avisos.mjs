import { esIncidente } from "./store.mjs";
export function gruposIncidentes(rows) {
  return [
    {
      titulo: "Seguridad y disponibilidad",
      clave: "seguridad",
      avisos: [
        ...rows.filter(esIncidente).map((c) => ({
          id: c.id,
          riesgo: c.riesgo,
          nombre: c.nombre,
          dia: c.fecha,
          tipo: c.incidente.tipo,
          texto: c.resumen,
          consejo: c.accion,
          fuentes: c.fuentes.slice(0, 2),
          detalle: "/casos/" + c.id,
        })),
        {
          id: "data593-2026",
          nombre: "DATA593",
          dia: "2026-12-28",
          tipo: "Interrupción del servicio",
          texto:
            "Usuarios reportaron problemas de acceso a la aplicación. La Dirección Nacional de Registros Públicos informó de intermitencias en la conexión entre sistemas. El aviso no establece una relación con el ataque al Registro Civil.",
          fuentes: [
            {
              medio: "DINARP",
              url: "https://x.com/DinarpEc/status/2137693655087333419",
            },
            {
              medio: "Usuarios Digitales",
              url: "https://x.com/usuariosdigital/status/2137706654254977280",
            },
          ],
        },
      ].sort((a, b) => b.dia.localeCompare(a.dia)),
    },
    {
      titulo: "Posibles exposiciones en revisión",
      clave: "revision",
      avisos: [
        {
          id: "agrocalidad-2026",
          nombre: "Agrocalidad",
          dia: "2026-12-28",
          tipo: "Origen sin verificar",
          texto:
            "VECERT reportó una posible filtración de nombres, identificaciones y datos de contacto. Usuarios Digitales difundió ese mismo reporte. Se desconoce si los datos proceden de la entidad y cuántas personas estarían afectadas.",
          fuentes: [
            {
              medio: "VECERT",
              url: "https://x.com/VECERTRadar/status/2137709118307602605",
            },
            {
              medio: "Usuarios Digitales",
              url: "https://x.com/usuariosdigital/status/2137725101173035448",
            },
          ],
        },
        {
          id: "otavalo-2026",
          nombre: "Municipio de Otavalo",
          dia: "2026-12-28",
          tipo: "Posible acceso sin autorización",
          texto:
            "Usuarios Digitales advirtió que un sistema municipal podría permitir consultar datos personales sin iniciar sesión. Falta corroborar el aviso y determinar si alguien accedió a esos datos.",
          fuentes: [
            {
              medio: "Usuarios Digitales",
              url: "https://x.com/usuariosdigital/status/2137638698447687853",
            },
          ],
        },
      ].filter((aviso) => !rows.some((c) => c.id === aviso.id)),
    },
  ];
}
export function incidentesRegistro(rows) {
  return gruposIncidentes(rows).flatMap(({ avisos }) =>
    avisos.map((a) => ({
      id: a.id,
      nombre: a.nombre,
      fecha: a.dia,
      revision: a.dia,
      titulo: a.tipo,
      resumen: a.texto,
      categoria: "incidente",
      sector: "Sector público",
      riesgo: a.riesgo,
      incidente: { tipo: a.tipo },
      datos: [],
      href: a.detalle ?? "/incidentes#" + a.id,
    })),
  );
}
