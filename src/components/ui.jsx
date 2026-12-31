import {
  ShieldCheck,
  Info,
  Ambulance,
  CarFront,
  HeartPulse,
  Fingerprint,
  Microscope,
  ShieldQuestion,
  Plane,
  Hospital,
  Landmark,
  Table2,
  Building2,
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  UsersRound,
  BadgeCheck,
  ShieldAlert,
  Clock3,
  Database,
} from "lucide-react";
import {
  entidadSlug,
  incidentes,
  filtraciones,
  personas,
  gravedad,
} from "../../lib/shared.mjs";
import { logos, logosIncidentes } from "../../lib/logos.mjs";

const entidades = Object.values(logos);
const incidentesCompactos = Object.values(logosIncidentes);

export function Logo({ archivo, size }) {
  const compacto = size === 24 && incidentesCompactos.includes(archivo);
  const archivos = compacto ? incidentesCompactos : entidades;
  const index = archivos.indexOf(archivo);
  if (index === -1)
    return (
      <img
        className="orgLogo"
        src={"/logos/" + archivo}
        loading="lazy"
        decoding="async"
        width={size}
        height={size}
        alt=""
      />
    );
  return (
    <span
      aria-hidden="true"
      className={compacto ? "orgLogo logoIncidente" : "orgLogo logoEntidad"}
      style={{
        "--size": size + "px",
        backgroundPositionY: (100 * index) / (archivos.length - 1) + "%",
      }}
    />
  );
}

// Avoid attributing a customer's logo to its supplier or reusing the
// national coat of arms for unrelated agencies with identical favicons.
const icons = {
  "Proveedor de cooperativas": Landmark,
  "Centro de Ciencias Forenses de Santa Elena": Microscope,
  "Corporación Registro Civil de Guayaquil": Fingerprint,
  "ECU 911": Ambulance,
  "Ministerio de Salud Pública (MSP)": HeartPulse,
  "Agencia Nacional de Tránsito (ANT)": CarFront,
  "Hospital General Guasmo Sur": Hospital,
  "Proveedor de Pichincha Miles": Plane,
  DataBook: Database,
  "Lista colaborativa": Table2,
  Novaestrat: Database,
};
export function Entity({ nombre, size = 24 }) {
  if (Object.hasOwn(logosIncidentes, nombre))
    return <Logo archivo={logosIncidentes[nombre]} size={size} />;
  if (Object.hasOwn(logos, nombre))
    return <Logo archivo={logos[nombre]} size={size} />;
  const RenderIcon = Object.hasOwn(icons, nombre) ? icons[nombre] : Building2;
  return (
    <span aria-hidden="true" className={"entity e-" + entidadSlug(nombre)}>
      <RenderIcon size={21} />
    </span>
  );
}
export function Status({ c, tipo = "filtracion" }) {
  const evento = tipo === "incidente";
  const key = evento ? c.incidente.estado : c.filtracion;
  const title = evento && c.id === "banco-de-machala-2026" && key === "sin_confirmar" ? "Sin verificar" : evento ? incidentes[key] : filtraciones[key];
  const positive = key === "confirmado" || key === "documentada",
    denial = key.startsWith("descartad");
  const Icon = positive
    ? BadgeCheck
    : denial
      ? Info
      : key === "en_investigacion"
        ? ShieldQuestion
        : Clock3;
  return (
    <span
      className={
        "status " +
        (positive
          ? "confirmed"
          : denial
            ? "clarified"
            : key === "en_investigacion"
              ? "investigating"
              : "pending")
      }
    >
      <Icon size={15} aria-hidden="true" />
      {title}
    </span>
  );
}
export function Summary({ c }) {
  return (
    <dl className="verification" aria-label="Estado del caso">
      <div>
        <dt>
          <ShieldAlert size={17} aria-hidden="true" />
          {c.incidente.tipo}
        </dt>
        <dd>
          <Status tipo="incidente" c={c} />
        </dd>
      </div>
      <div>
        <dt>
          <Database size={17} aria-hidden="true" />
          Filtración de datos
        </dt>
        <dd>
          <Status c={c} />
        </dd>
      </div>
      <div>
        <dt>
          <UsersRound size={17} aria-hidden="true" />
          Personas afectadas
        </dt>
        <dd>
          <strong>{personas(c)}</strong>
        </dd>
      </div>
      {c.motivoGravedad && (
        <div className="severity">
          <dt>
            <a href="/criterios#gravedad">{c.riesgo ? "Gravedad potencial" : "Gravedad"}</a>
          </dt>
          <dd>
            <Risk c={c} />
          </dd>
          <dd className="reason">{c.motivoGravedad}</dd>
        </div>
      )}
    </dl>
  );
}
export function Risk({ c }) {
  return c.riesgo ? (
    <span className={"risk " + c.riesgo.replace(" ", "-")}>
      <span className="risk-label">Gravedad potencial</span>
      {gravedad[c.riesgo]}
    </span>
  ) : (
    <span className="none">No determinada</span>
  );
}
export function Intro({ kicker, title, children }) {
  return (
    <section className="intro">
      <div className="wrap">
        <div className="kicker">{kicker}</div>
        <h1>{title}</h1>
        <div className="lead">{children}</div>
      </div>
    </section>
  );
}
export function Crumbs({ label, section = "Registro", href = "/" }) {
  return (
    <nav aria-label="Ruta" className="crumbs">
      <a href={href}>{section}</a>
      <ChevronRight size={15} />
      <span>{label}</span>
    </nav>
  );
}
export function External({ href, children }) {
  return (
    <a className="out" href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <ArrowUpRight size={15} />
    </a>
  );
}
export function More({ href, children }) {
  return (
    <a href={href} className="more">
      {children}
      <ArrowRight size={17} />
    </a>
  );
}
export function Help() {
  return (
    <div className="help">
      <div>
        <ShieldCheck size={26} />
        <div>
          <h2>¿Qué hago si se filtraron mis datos?</h2>
          <p>
            Encuentra los pasos que puedes seguir según la información expuesta.
          </p>
        </div>
      </div>
      <a className="btn" href="/guias">
        Ver recomendaciones <ArrowRight size={17} />
      </a>
    </div>
  );
}
export function Flag() {
  return <span className="flag" aria-hidden="true" />;
}
