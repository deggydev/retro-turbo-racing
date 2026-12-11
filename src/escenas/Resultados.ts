import { gsap } from 'gsap';
import { EscenaMenu } from '../ui/base';
import { txt, C, ANCHO, Lista, panel, pie, formatoTiempo, hexT } from '../ui/estilo';
import type { TeclasMenu } from '../ui/entrada';
import { flujo, vitrina } from '../estado';
import { PUNTOS_CAMPEONATO, type Resultado } from '../juego/carrera';
import { CIRCUITOS, circuitoPorId } from '../config/circuitos';
import { VEHICULOS, vehiculoPorId } from '../config/vehiculos';
import { progreso, guardar, nivelActual, darLogro, LOGROS } from '../nucleo/progreso';
import { audio } from '../nucleo/audio';

interface Recompensa { xp: number; notas: string[]; evo: number | null }
const procesados = new WeakMap<Resultado, Recompensa>();

function procesar(r: Resultado): Recompensa {
  if (procesados.has(r)) return procesados.get(r)!;
  const pr = progreso;
  const circ = flujo.circuito;
  const notas: string[] = [];
  const carreraReal = r.modo === 'rapida' || r.modo === 'campeonato' || r.modo === 'eliminacion';
  let xp = 0;
  if (carreraReal) xp = (r.total - r.posicion + 1) * 15 + (r.gano ? 60 : 0);
  else if (r.modo === 'contrarreloj') xp = 30 + (r.fantasmaNuevo ? 40 : 0);
  else if (r.modo === 'supervivencia') xp = r.vueltas * 35;
  else if (r.modo === 'practica') xp = 10 + r.vueltas * 5;
  if (r.modo !== 'espectador') xp += r.monedas + r.miniturbos * 2;
  const antes = nivelActual();
  pr.xp += xp;
  pr.monedas += r.monedas;
  const despues = nivelActual();
  if (despues > antes) {
    notas.push(`¡SUBISTE AL NIVEL ${despues}!`);
    for (const v of VEHICULOS) if (v.nivelRequerido > antes && v.nivelRequerido <= despues) notas.push(`Nuevo vehículo: ${v.nombre}`);
  }
  const esOficial = CIRCUITOS.some((c) => c.id === circ.id);
  if (carreraReal && r.posicion > 0 && r.posicion <= 3 && esOficial && !pr.circuitosPodio.includes(circ.id)) {
    pr.circuitosPodio.push(circ.id);
    const i = CIRCUITOS.findIndex((c) => c.id === circ.id);
    if (CIRCUITOS[i + 1]) notas.push(`Circuito desbloqueado: ${CIRCUITOS[i + 1].nombre}`);
  }
  if (r.modo !== 'espectador' && esOficial && !pr.circuitosCorridos.includes(circ.id)) pr.circuitosCorridos.push(circ.id);
  if (r.modo !== 'espectador') {
    const rec = (pr.records[circ.id] ??= {});
    if (r.mejorVuelta && (!rec.vuelta || r.mejorVuelta < rec.vuelta)) {
      rec.vuelta = r.mejorVuelta;
      notas.push('Nuevo récord de vuelta');
    }
    const terminado = r.clasificacion.find((f) => f.esJugador)?.terminado;
    if ((r.modo === 'rapida' || r.modo === 'campeonato') && terminado && (!rec.carrera || r.tiempo < rec.carrera)) {
      rec.carrera = r.tiempo;
      notas.push('Nuevo récord de carrera');
    }
  }
  if (r.fantasmaNuevo) pr.fantasmas[circ.id] = r.fantasmaNuevo;
  // evolución del vehículo al ganar
  let evo: number | null = null;
  const dv = pr.vehiculos[pr.vehiculoActual];
  if (r.gano && carreraReal) {
    dv.victorias++;
    const nueva = dv.victorias >= 3 ? 3 : 2;
    if (nueva > dv.evo) {
      dv.evo = nueva;
      evo = nueva;
    }
  }
  const e = pr.estad;
  if (r.modo !== 'espectador') e.carreras++;
  if (r.gano && carreraReal) e.victorias++;
  e.miniturbos += r.miniturbos;
  e.poderes += r.poderes;
  e.velMax = Math.max(e.velMax, r.velMax);
  if (r.modo === 'supervivencia') e.supervivencia = Math.max(e.supervivencia, r.vueltas);
  // campeonato
  const camp = flujo.campeonato;
  if (r.modo === 'campeonato' && camp) {
    r.clasificacion.forEach((f, i) => (camp.puntos[f.nombre] = (camp.puntos[f.nombre] ?? 0) + (PUNTOS_CAMPEONATO[i] ?? 0)));
    camp.indice++;
    if (camp.indice >= camp.ids.length) {
      const orden = Object.entries(camp.puntos).sort((a, b) => b[1] - a[1]);
      if (orden[0]?.[0] === 'TÚ') {
        e.campeonatos++;
        notas.push('¡CAMPEÓN DEL CAMPEONATO!');
      }
    }
  }
  // logros
  const logro = (id: string, cond: boolean) => {
    if (cond && darLogro(id)) notas.push(`LOGRO: ${LOGROS.find((l) => l.id === id)!.nombre}`);
  };
  logro('primera', e.victorias >= 1);
  logro('podio5', carreraReal && r.posicion <= 3 && e.carreras >= 5);
  logro('derrapero', e.miniturbos >= 50);
  logro('monedas', pr.monedas >= 1000);
  logro('intocable', r.gano && carreraReal && r.sinDano);
  logro('fantasma', r.modo === 'contrarreloj' && r.recordVuelta);
  logro('campeon', e.campeonatos >= 1);
  logro('evolucion', Object.values(pr.vehiculos).some((v) => v.evo >= 3));
  logro('trotamundos', CIRCUITOS.every((c) => pr.circuitosCorridos.includes(c.id)));
  logro('velocidad', e.velMax >= 300);
  logro('superviviente', e.supervivencia >= 5);
  logro('poderoso', e.poderes >= 100);
  guardar();
  const rec = { xp, notas, evo };
  procesados.set(r, rec);
  return rec;
}

export default class Resultados extends EscenaMenu {
  private lista!: Lista;
  constructor() {
    super('Resultados');
  }
  create() {
    const r = flujo.ultimoResultado;
    if (!r) {
      this.scene.start('Menu');
      return;
    }
    this.base(3.2);
    audio.musica(0);
    const v = vehiculoPorId(progreso.vehiculoActual);
    const dv = progreso.vehiculos[v.id];
    const rec = procesar(r);
    vitrina().poner(v, dv.color, dv.evo, dv.skin, dv.calco);
    vitrina().animar(null);

    // título
    let titulo = r.gano ? '¡GANASTE!' : r.posicion > 0 ? `LLEGASTE ${r.posicion}°` : 'FIN';
    if (r.modo === 'contrarreloj') titulo = r.fantasmaNuevo ? '¡NUEVO RÉCORD!' : 'CONTRARRELOJ';
    if (r.modo === 'supervivencia') titulo = `AGUANTASTE ${r.vueltas} VUELTAS`;
    if (r.modo === 'eliminacion' && !r.gano) titulo = 'TE ELIMINARON';
    if (r.modo === 'espectador') titulo = 'CARRERA TERMINADA';
    if (r.destruido && r.modo === 'supervivencia') titulo = `DESTRUIDO EN LA VUELTA ${r.vueltas + 1}`;
    const t = txt(this, 20, 16, titulo, { titulo: true, tam: 16, color: r.gano ? C.acentoT : C.texto, sombra: true });
    gsap.from(t, { x: -200, duration: 0.5, ease: 'back.out' });
    txt(this, 20, 38, `${flujo.circuito.nombre} · tiempo ${formatoTiempo(r.tiempo)} · mejor vuelta ${formatoTiempo(r.mejorVuelta)}`, { color: C.tenue });

    // clasificación
    panel(this, 14, 58, 330, 196, C.fondo, 0.85);
    const camp = flujo.campeonato;
    const filas = r.modo === 'campeonato' && camp
      ? Object.entries(camp.puntos).sort((a, b) => b[1] - a[1]).map(([n, p], i) => `${String(i + 1).padStart(2)}. ${n.padEnd(12).slice(0, 12)} ${String(p).padStart(3)} pts`)
      : r.clasificacion.map((f, i) => `${String(i + 1).padStart(2)}. ${f.nombre.padEnd(12).slice(0, 12)} ${f.vehiculo.padEnd(10).slice(0, 10)} ${f.eliminado ? 'ELIMINADO' : f.terminado ? formatoTiempo(f.tiempo) : '--'}`);
    txt(this, 24, 64, r.modo === 'campeonato' && camp ? `CAMPEONATO · carrera ${camp.indice}/${camp.ids.length}` : 'CLASIFICACIÓN', { titulo: true, tam: 8, color: C.acentoT });
    filas.slice(0, 12).forEach((f, i) => {
      const esJug = f.includes('TÚ');
      const tt = txt(this, 24, 80 + i * 14, f, { tam: 15, color: esJug ? C.acentoT : C.texto, mono: true });
      gsap.from(tt, { alpha: 0, x: 10, delay: 0.2 + i * 0.05, duration: 0.2 });
    });

    // recompensas
    panel(this, 356, 196, 270, 128, C.fondo, 0.85);
    txt(this, 366, 202, 'RECOMPENSAS', { titulo: true, tam: 8, color: C.acentoT });
    const lineas = [`+${rec.xp} XP · +${r.monedas} monedas · ${r.miniturbos} mini turbos`, ...rec.notas];
    txt(this, 366, 218, lineas.slice(0, 7).join('\n'), { tam: 14, ancho: 252 });

    if (rec.evo) {
      vitrina().animar('evolucion', true, 0.8);
      audio.evolucion();
      const e = txt(this, 492, 30, `¡EVOLUCIÓN!\nNIVEL ${rec.evo}`, { titulo: true, tam: 12, ox: 0.5, color: C.cianT, alinear: 'center', sombra: true });
      gsap.from(e, { scale: 3, alpha: 0, duration: 0.6, ease: 'back.out' });
      this.time.delayedCall(4000, () => vitrina().animar(null));
    } else if (r.gano) audio.victoria();

    const items = [];
    if (camp && camp.indice < camp.ids.length && r.modo === 'campeonato') {
      items.push({ texto: 'SIGUIENTE CARRERA', icono: 'ic-bandera', accion: () => {
        flujo.circuito = circuitoPorId(camp.ids[camp.indice]);
        this.ir('EscenaCarrera');
      } });
    } else if (r.modo !== 'campeonato') {
      items.push({ texto: 'REINTENTAR', icono: 'ic-reiniciar', accion: () => this.ir('EscenaCarrera') });
      items.push({ texto: 'OTRO CIRCUITO', icono: 'ic-ruta', accion: () => this.ir('Circuitos') });
    }
    items.push({ texto: 'MENÚ PRINCIPAL', icono: 'ic-casa', accion: () => { flujo.campeonato = null; this.ir('Menu'); } });
    this.lista = new Lista(this, 14, 262, 220, items, 24, 4);
    pie(this, '↑↓ elegir · ENTER aceptar');
    void ANCHO;
    void hexT;
  }
  cuadro(_dt: number, m: TeclasMenu) {
    this.lista?.manejar(m);
  }
}
