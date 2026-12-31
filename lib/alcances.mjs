// Desgloses de la revisión del 28 de diciembre. Cada cifra conserva su unidad
// y su fuente. Las revisiones posteriores usan el alcance editorial actualizado.
const cifras = {
  "interlab-2026": {
    medio: "Usuarios Digitales",
    filas: [
      [
        "Registros",
        "2 millones según la alerta. Interlab confirmó la extracción, pero no verificó esa cifra.",
      ],
    ],
    contexto:
      "El laboratorio investiga qué información salió de sus servidores. Un paciente puede tener varios exámenes.",
  },
  "saludsa-diciembre-2026": {
    medio: "Saludsa",
    filas: [
      ["Pagos", "182.000 registros de pago, según la estimación de Saludsa."],
      [
        "Documentos",
        "225.000 archivos, entre ellos órdenes de atención y solicitudes de autorización.",
      ],
    ],
    contexto:
      "Podrían figurar clientes, exclientes, beneficiarios y prestadores médicos. Una persona puede aparecer en ambos sistemas.",
  },
  "cne-padron-2026": {
    medio: "Enfoque",
    filas: [
      [
        "Padrón electoral",
        "La alerta mencionó 13,5 millones de registros. La cifra carece de verificación y el CNE descartó una vulneración.",
      ],
    ],
  },
  "cooperativas-2026": {
    medio: "El Comercio",
    filas: [
      [
        "Archivo",
        "La alerta describía un archivo de 35 GB. No se verificó su origen ni su tamaño.",
      ],
    ],
  },
  "registro-civil-2026": {
    medio: "Primicias",
    ruta: "122005",
    filas: [
      [
        "Identidad",
        "La denuncia mencionó 14,8 millones de registros sin verificar.",
      ],
      [
        "Fotografías",
        "Se alegó que había más de 10,6 millones de fotos de documentos de identidad (165 GB). La cifra sigue sin confirmar.",
      ],
    ],
  },
  "ant-2026": {
    medio: "Primicias",
    ruta: "121504",
    filas: [
      [
        "Archivo",
        "La alerta describía 17 millones de registros en 4 GB. No se verificó el contenido ni el origen del archivo.",
      ],
    ],
  },
  "whatsapp-2025": {
    medio: "Primicias",
    filas: [
      [
        "Cuentas",
        "El estudio identificó 16.024.559 cuentas vinculadas a números de Ecuador.",
      ],
      [
        "Fotos de perfil",
        "En el 48,19 % de esas cuentas se podía ver la foto de perfil.",
      ],
    ],
    personas:
      "Una persona puede tener varias cuentas. El número telefónico tampoco acredita residencia en Ecuador.",
  },
  "ministerio-salud-covid-2021": {
    medio: "El Universo",
    filas: [
      [
        "Base de pruebas",
        "Alrededor de 1,5 millones de personas figuraban en la base utilizada para el tablero de COVID-19.",
      ],
    ],
    personas:
      "El Ministerio no precisó cuántas de esas personas quedaron expuestas por la publicación.",
  },
  "facebook-2021": {
    medio: "El Comercio",
    filas: [["Cuentas", "El Comercio atribuyó 310.259 cuentas a Ecuador."]],
    contexto:
      "Facebook indicó que los datos recopilados no incluían contraseñas ni información financiera o médica.",
    personas:
      "Se desconoce cuántas personas distintas correspondían a esas cuentas.",
  },
  "novaestrat-2019": {
    medio: "Primicias",
    ruta: "novaestrat",
    filas: [
      [
        "Base expuesta",
        "Se estimaron 20,8 millones de registros en unos 18 GB.",
      ],
    ],
    personas:
      "Puede haber registros duplicados y datos de personas fallecidas. Se desconoce el total de personas distintas.",
  },
};

const volumen = {
  "nestle-ecuador-2026":
    "Nestlé no publicó cuántos expedientes se consultaron en Ecuador.",
  "registro-civil-guayaquil-2026":
    "La suspensión de trámites no acredita que se copiara información.",
  "iess-prestadores-2026":
    "El IESS no detalló cuántas gestiones de pago quedaron expuestas.",
  "ecu-911-octubre-2026":
    "Se desconoce cuántos audios o cámaras habría abarcado el supuesto acceso.",
  "ciencias-forenses-santa-elena-2026":
    "No se ha verificado la entrega de datos ni el número de registros.",
  "banco-de-machala-2026":
    "La consulta de la autoridad no establece si se extrajeron registros ni cuántos.",
  "cacpe-pastaza-2026":
    "No hay un recuento de documentos auténticos que se hayan expuesto.",
  "mercado-mayorista-ambato-2026":
    "No se identificó una base expuesta ni un volumen de registros.",
  "universidad-agraria-2026":
    "La interrupción del portal no permite establecer si se copiaron expedientes.",
  "segura-ep-2026":
    "Se desconoce si se transfirieron grabaciones y qué periodo abarcarían.",
  "lista-colaborativa-2025":
    "No hay una cifra verificada de entradas en el archivo compartido.",
  "hospital-guasmo-sur-2025":
    "Se desconoce cuántos registros contenía el supuesto documento interno.",
  "cedhu-2024":
    "La organización no precisó cuántos mensajes o adjuntos quedaron expuestos.",
  "ecu-911-funerarias-2024":
    "No hay un recuento de llamadas vinculadas con los avisos a funerarias.",
  "proveedor-pichincha-miles-2021":
    "No se publicó el número de registros a los que accedieron en el sistema del proveedor.",
  "databook-2019":
    "No se verificó el tamaño de la base que supuestamente se ofrecía por suscripción.",
};

const aclaraciones = {
  "cnt-2021": [
    [
      "Servicios afectados",
      "Facturación, activación y recargas. El Ministerio informó que las conexiones siguieron funcionando.",
    ],
    ["Datos mencionados", "Información de clientes de telefonía e internet."],
    [
      "Personas afectadas",
      "El Ministerio descartó la exposición de datos de los abonados.",
    ],
  ],
  "ministerio-salud-2023": [
    [
      "Datos mencionados",
      "Registros de vacunación, según la alerta de marzo de 2023.",
    ],
    [
      "Volumen",
      "El Ministerio negó la vulneración. No hay un recuento verificado de registros ni de personas afectadas.",
    ],
  ],
};

export function alcanceFicha(c) {
  const vigente =
    c.revision === "2026-12-28" && c.personasAfectadas.total === null;
  if (vigente && aclaraciones[c.id]) {
    return { filas: aclaraciones[c.id], contexto: c.alcance };
  }
  const dato = vigente && cifras[c.id];
  const fuente =
    dato &&
    c.fuentes.find(
      (f) =>
        f.medio === dato.medio && (!dato.ruta || f.url.includes(dato.ruta)),
    );
  const desglose = fuente && dato;
  const cantidad = vigente && volumen[c.id];
  return {
    fuente,
    contexto: desglose?.contexto ?? (desglose || cantidad ? c.alcance : null),
    filas: [
      ...(desglose?.filas ?? [
        [cantidad ? "Volumen" : "Alcance", cantidad || c.alcance],
      ]),
      ["Datos mencionados", c.detalle.replace(/([^.!?])$/, "$1.")],
      ["Personas afectadas", desglose?.personas ?? c.personasAfectadas.nota],
    ],
  };
}

export const avisosBreves = {
  "cosede-2026": [
    ["Datos mencionados", "El aviso alude a credenciales. Se desconoce si hubo acceso a información personal."],
    ["Alcance", "La cifra internacional no determina el impacto en Ecuador."],
  ],
  "tigo-movistar-2026": [
    ["Datos mencionados", "El anuncio menciona información de clientes. La extracción sigue sin verificar."],
    ["Alcance", "Los registros anunciados no permiten contar personas distintas."],
  ],
  "data593-2026": [
    ["Servicio afectado", "La validación de identidad podía retrasar el registro en la aplicación."],
    ["Alcance", "DINARP no indicó cuántas personas tuvieron problemas ni dio una fecha de solución."],
    ["Datos personales", "El comunicado no reporta exposición de datos ni establece un vínculo con el ataque al Registro Civil."],
  ],
  "agrocalidad-2026": [
    [
      "Datos mencionados",
      "Nombres, identificaciones y datos de contacto. El origen sigue sin verificar.",
    ],
    [
      "Volumen",
      "Se desconoce cuántos registros o personas incluiría el conjunto.",
    ],
  ],
  "otavalo-2026": [
    [
      "Datos mencionados",
      "Información personal sin detalle de los campos que se podían consultar.",
    ],
    [
      "Volumen",
      "No se ha verificado si hubo consultas ni cuántos registros habrían quedado accesibles.",
    ],
  ],
  "codigo-postal-2026": [
    [
      "Datos",
      "La captura muestra una verificación engañosa. No identifica información extraída.",
    ],
    [
      "Alcance",
      "Se desconoce cuántos visitantes siguieron las instrucciones o sufrieron una infección.",
    ],
  ],
};
