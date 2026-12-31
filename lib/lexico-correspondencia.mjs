// Lista editorial independiente de los documentos y de cualquier entrada de Neon.
// Ampliar únicamente con instituciones y vocabulario público revisados.
export const entidades = new Set([
  "Agrocalidad",
  "Banco de Machala",
  "COSEDE",
  "ECU 911",
  "Fiscalía General del Estado",
  "Millicom (Tigo Ecuador)",
  "Ministerio de Salud Pública (MSP)",
  "Ministerio de Telecomunicaciones y de la Sociedad de la Información (MINTEL)",
  "Municipio de Otavalo",
  "Primicias",
  "Registro Civil de Ecuador",
  "Superintendencia de Protección de Datos Personales (SPDP)",
  "VECERT Foundation",
]);
export const palabras = new Set(
  `
a abierta abril acceso accesos acciones acerca aclaración aclaró acto actuaciones
actualizaciones actualización adecuados adoptadas advirtió afectación afectadas afectados
afectara agosto agradeceríamos agraria agrocalidad al alcance alerta alertas alguna algún
allanamientos ambato amenazas ant ante anterior anuncio anuncios anunció análisis archivo
así atribuible atribuir atribuirla atribuyó audios aunque autenticidad autoridad autoridades
autorización autorizado aviso aún bajo banco buscamos cacpe cada canal caso centro ciencias
cifras circulación citar ciudadanía civil clientes cobertura comercialización como compartir
competente competentes comprobada comprobó comunicación comunicado comunicados comunicó con
concluido conclusiones conclusión confirmación confirmados confirmar confirmarse confirmó
constancia consulta consultar consultas contactadas contacto continúa cooperativas
corrección corresponde correspondiente cosede credenciales cronología cualquier cubran
cédulas código cómo databook datos de debemos deben declaración del denuncia denuncias
descarta descartar descartó detalles detectaron determinado determinar determinó diciembre
difundió difusión digitales dispone disponible distinguir distintos documento documentos
documentó dos e ecuador el electrónica elena emergencia emergencias emitir en encontrado
encontraron encuentra enero enlace enlaces entidad entre entrega entrevista ep equipo es esa
esta establecer estado está evaluación evidencias excluimos existe existen existencia
existentes exposición expuestas expuesto extracción falsa familiares familias febrero fecha
ficha filtración forenses forma formal formalmente fotografías fue fuentes fundamento
funeraria funerarias general gestión globales guasmo guayaquil ha han hasta hay hechos hemos
hipótesis hora hospital hubo huellas identificar identificó impacto imágenes incidente
incluyó indebido independiente indicar indicios indicó indique informa información informe
informó ingreso inspecciones institucional institución intendencia internacional interno
investiga investigaciones investigación julio junio jurídico la las lineamientos llamadas lo
local los machala mantiene marzo material mayo mayorista medida medidas medio mencionado
mencionó mercado ministerio mitigación momento muestras municipal más médicos necesario ni
no notificadas notificamos notificó noviembre nuevas nuevos número o octubre oficial oficio
once operativa organizaciones orientaciones orientación origen otavalo otra otro pantalla
para parte pastaza pedido pedimos pendiente permite permiten permitió personal personales
personas podamos podemos podido podrá por portal posible posibles postal posterior
posteriores precisar preguntamos prensa presencia presenta presentarse presunta prevención
preventivas primicias privacidad procedencia procedimiento procedía pronunciamiento
pronunciamientos protección proveedor publicado publicar publicó pudieron pudo pueda pueden
punto pública públicamente públicas público públicos que quedó quito qué recepción recibió
recoge recogió recomendaciones recomendada redacción referencia registrada registro
registros relacionadas remitió reporte reportes requerimiento requerimientos requiere
requisitos reserva reservada resoluciones resolución respetando responsable respuesta
restablecido restricciones resultados revisar revisión santa se seguimiento segura seguridad
según sensibles septiembre ser servicio si siendo sigue sin sistemas sobre solicitamos
solicitar solicitud solicitudes solicitó solo spdp su sur sus sustenta también tercero
terceros terminó testimonio tigo tomadas tras trasladar tres trámite u un una universidad
usuarios utilizar varias vecert vehiculares verificación verificado verificados verificar
verificaron versiones versión videovigilancia vimasistem vulneración vía y área índice
última últimos únicamente
`
    .trim()
    .split(/\s+/),
);
