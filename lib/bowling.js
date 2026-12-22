// =====================================================
// BOWLING: puntaje, tablas y estadísticas
// =====================================================
// Todo el cálculo del bowling, sin nada de pantalla. Lo usan el sitio, la
// app de carga y la API, así los tres validan y puntúan igual.
//
// Es un script común (sin import ni export) que deja todo en
// globalThis.Bowling: el navegador lo carga con <script> y la API con
// import '../lib/bowling.js'. Por eso no está repetido, como sí pasa con
// deportes.js.
//
// Cómo se representa una línea: una lista de 10 cuadros, y cada cuadro es
// la lista de pinos de cada tiro. [[10], [7, 3], [9, 0], ...]. En el
// archivo va escrita como en la pantalla del bowling: "X 7/ 9- ...".
// =====================================================

(function (raiz) {
    const CUADROS = 10;
    // Líneas "fantasma" con el promedio del grupo que se le suman a cada uno
    // en el ranking: la misma idea (y la misma cantidad) que el PG* de la
    // Nations League. Una sola línea buena no alcanza para quedar primero.
    const LINEAS_FANTASMA = 4;

    const suma = lista => lista.reduce((a, b) => a + b, 0);
    const esStrike = cuadro => cuadro[0] === 10;
    const esSpare = cuadro => cuadro.length > 1 && cuadro[0] < 10 && cuadro[0] + cuadro[1] === 10;

    // ---------- Un cuadro ----------

    // Pinos que quedan parados para el próximo tiro del cuadro `i` (0 a 9),
    // o null si el cuadro ya está completo.
    function pinosEnPie(cuadro, i) {
        const [a, b, c] = cuadro;
        if (a === undefined) return 10;
        if (i < CUADROS - 1) {
            return a === 10 || b !== undefined ? null : 10 - a;
        }
        // Último cuadro: con strike o spare hay tiros extra
        if (b === undefined) return a === 10 ? 10 : 10 - a;
        if (c !== undefined) return null;
        if (a === 10) return b === 10 ? 10 : 10 - b;
        return a + b === 10 ? 10 : null;
    }

    // ¿El próximo tiro va contra los 10 pinos? (si no, es para el spare)
    function pinosRecienArmados(cuadro) {
        if (cuadro.length === 0) return true;
        if (cuadro.length === 1) return cuadro[0] === 10;
        return cuadro[0] === 10 ? cuadro[1] === 10 : true;
    }

    const cuadroCompleto = (cuadro, i) => pinosEnPie(cuadro, i) === null;
    const lineaVacia = () => Array.from({ length: CUADROS }, () => []);
    const lineaCompleta = cuadros => cuadros.length === CUADROS && cuadros.every(cuadroCompleto);

    // Los símbolos de cada tiro: [7, 3] -> ['7', '/']
    function simbolos(cuadro) {
        const salida = [];
        cuadro.forEach((pinos, k) => {
            const armados = pinosRecienArmados(cuadro.slice(0, k));
            if (armados && pinos === 10) salida.push('X');
            else if (!armados && cuadro[k - 1] + pinos === 10) salida.push('/');
            else salida.push(pinos === 0 ? '-' : String(pinos));
        });
        return salida;
    }

    // ---------- Texto <-> cuadros ----------

    const aTexto = cuadros => cuadros.map(c => simbolos(c).join('')).join(' ');

    // Lee "X 7/ 9- ..." y devuelve { cuadros } o { error }. Exige la línea
    // completa y bien escrita: 10 cuadros, sin tiros de más ni imposibles.
    function leerTexto(texto) {
        const partes = String(texto == null ? '' : texto).trim().toUpperCase().split(/\s+/);
        if (partes.length !== CUADROS) {
            return { error: `La línea tiene que tener ${CUADROS} cuadros` };
        }
        const cuadros = [];
        for (let i = 0; i < CUADROS; i++) {
            const cuadro = [];
            for (const s of partes[i]) {
                const parados = pinosEnPie(cuadro, i);
                if (parados === null) return { error: `El cuadro ${i + 1} tiene tiros de más` };
                const armados = pinosRecienArmados(cuadro);
                let pinos;
                if (s === 'X' && armados) pinos = 10;
                else if (s === '/' && !armados) pinos = parados;
                else if (s === '-') pinos = 0;
                else if (/[1-9]/.test(s)) pinos = Number(s);
                else return { error: `El cuadro ${i + 1} tiene un símbolo que no va: "${s}"` };
                // Los que completan los 10 se escriben siempre con X o /
                if (s !== 'X' && s !== '/' && pinos >= parados) {
                    return { error: `En el cuadro ${i + 1} no puede haber ${s} pinos` };
                }
                cuadro.push(pinos);
            }
            if (!cuadroCompleto(cuadro, i)) return { error: `El cuadro ${i + 1} está incompleto` };
            cuadros.push(cuadro);
        }
        return { cuadros };
    }

    // ---------- Puntaje ----------

    // Puntaje acumulado en cada cuadro, con las reglas oficiales: el strike
    // suma los 2 tiros siguientes y el spare el siguiente. Da null desde el
    // primer cuadro que todavía no se puede cerrar (faltan tiros).
    function acumulados(cuadros) {
        const salida = [];
        let total = 0;
        for (let i = 0; i < CUADROS; i++) {
            const cuadro = cuadros[i] || [];
            let puntos = null;
            if (cuadroCompleto(cuadro, i)) {
                const extra = i === CUADROS - 1 ? 0 : (esStrike(cuadro) ? 2 : (esSpare(cuadro) ? 1 : 0));
                const siguientes = tirosSiguientes(cuadros, i, extra);
                if (siguientes) puntos = suma(cuadro) + suma(siguientes);
            }
            if (puntos === null) {
                while (salida.length < CUADROS) salida.push(null);
                return salida;
            }
            total += puntos;
            salida.push(total);
        }
        return salida;
    }

    // Los `n` tiros que siguen al cuadro i, o null si todavía no están.
    function tirosSiguientes(cuadros, i, n) {
        const tiros = [];
        for (let k = i + 1; k < CUADROS && tiros.length < n; k++) {
            const cuadro = cuadros[k] || [];
            tiros.push(...cuadro);
            // Un cuadro a medias corta: no se puede saltear al que sigue
            if (tiros.length < n && !cuadroCompleto(cuadro, k)) return null;
        }
        return tiros.length >= n ? tiros.slice(0, n) : null;
    }

    const puntaje = cuadros => acumulados(cuadros)[CUADROS - 1];

    // Lo que va sumando una línea sin terminar (el último cuadro cerrado).
    const puntajeParcial = cuadros =>
        acumulados(cuadros).reduce((ultimo, p) => (p === null ? ultimo : p), 0);

    // ---------- Archivo ----------

    // Devuelve [{ torneo, fecha, jugador, cuadros (texto) }] con el número de
    // línea. No valida los cuadros: eso lo hace cada uno que los usa.
    function parsearArchivo(contenido) {
        const filas = [];
        String(contenido || '').split('\n').forEach((renglon, indice) => {
            const l = renglon.trim();
            if (!l || l.startsWith('#')) return;
            const p = l.split(',').map(x => x.trim());
            if (p.length !== 4 || p[0].toLowerCase() === 'torneo') return;
            filas.push({ indice, torneo: p[0], fecha: p[1], jugador: p[2], cuadros: p[3] });
        });
        return filas;
    }

    // "5/1/2027" -> 20270105, para ordenar
    function claveFecha(fecha) {
        const p = String(fecha).split('/').map(n => parseInt(n, 10));
        return p.length === 3 && !p.some(isNaN) ? p[2] * 10000 + p[1] * 100 + p[0] : 0;
    }

    // ---------- Torneos ----------

    // Torneos en orden cronológico, cada uno con su tabla de mayor a menor.
    // Los empatados comparten puesto y el que sigue saltea (1°, 1°, 3°): con
    // dos campeones no hay subcampeón. Una línea mal escrita se ignora.
    function armarTorneos(filas) {
        const porNombre = new Map();
        filas.forEach(f => {
            const { cuadros, error } = leerTexto(f.cuadros);
            if (error) {
                if (typeof console !== 'undefined') console.warn(`Bowling: ${f.torneo}, ${f.jugador}: ${error}`);
                return;
            }
            if (!porNombre.has(f.torneo)) {
                porNombre.set(f.torneo, { nombre: f.torneo, fecha: f.fecha, tabla: [] });
            }
            const t = porNombre.get(f.torneo);
            t.tabla.push(resumirLinea(f.jugador, cuadros));
        });

        const torneos = [...porNombre.values()];
        torneos.forEach(t => {
            t.tabla = conPuestos(t.tabla);
            t.campeones = t.tabla.filter(l => l.puesto === 1).map(l => l.jugador);
            t.subcampeones = t.tabla.filter(l => l.puesto === 2).map(l => l.jugador);
        });
        // sort es estable: el mismo día respeta el orden del archivo
        return torneos.sort((a, b) => claveFecha(a.fecha) - claveFecha(b.fecha));
    }

    function conPuestos(tabla) {
        const orden = tabla.slice().sort((a, b) => b.total - a.total);
        orden.forEach((l, i) => {
            l.puesto = i > 0 && orden[i - 1].total === l.total ? orden[i - 1].puesto : i + 1;
        });
        return orden;
    }

    // Strikes, spares y abiertos se cuentan POR CUADRO (siempre suman 10):
    // los tiros extra del último no cuentan. La racha sí los tiene en cuenta.
    function resumirLinea(jugador, cuadros) {
        const strikes = cuadros.filter(esStrike).length;
        const spares = cuadros.filter(esSpare).length;
        let racha = 0, rachaMax = 0;
        cuadros.forEach(c => simbolos(c).forEach(s => {
            racha = s === 'X' ? racha + 1 : 0;
            rachaMax = Math.max(rachaMax, racha);
        }));
        return {
            jugador, cuadros,
            acumulados: acumulados(cuadros),
            total: puntaje(cuadros),
            strikes, spares, abiertos: CUADROS - strikes - spares,
            rachaStrikes: rachaMax
        };
    }

    // ---------- Estadísticas y ranking ----------

    // Una fila por jugador, ordenada por promedio ajustado:
    //   (4 × promedio del grupo + sus puntos) / (4 + sus líneas)
    function estadisticas(torneos) {
        const por = {};
        let puntosTodos = 0, lineasTodas = 0;
        torneos.forEach(t => t.tabla.forEach(l => {
            const s = por[l.jugador] || (por[l.jugador] = {
                jugador: l.jugador, pj: 0, puntos: 0, mejor: 0, peor: Infinity,
                strikes: 0, spares: 0, abiertos: 0, rachaStrikes: 0, titulos: 0, podios: 0
            });
            s.pj++;
            s.puntos += l.total;
            s.mejor = Math.max(s.mejor, l.total);
            s.peor = Math.min(s.peor, l.total);
            s.strikes += l.strikes;
            s.spares += l.spares;
            s.abiertos += l.abiertos;
            s.rachaStrikes = Math.max(s.rachaStrikes, l.rachaStrikes);
            if (l.puesto === 1) s.titulos++;
            if (l.puesto <= 3) s.podios++;
            puntosTodos += l.total;
            lineasTodas++;
        }));

        const promedioGrupo = lineasTodas ? puntosTodos / lineasTodas : 0;
        return Object.values(por).map(s => {
            const sinStrike = s.pj * CUADROS - s.strikes;
            return {
                ...s,
                promedio: s.puntos / s.pj,
                ajustado: (LINEAS_FANTASMA * promedioGrupo + s.puntos) / (LINEAS_FANTASMA + s.pj),
                pctStrikes: s.strikes / (s.pj * CUADROS),
                // De los cuadros que no fueron strike, cuántos cerró
                pctSpares: sinStrike ? s.spares / sinStrike : 0
            };
        }).sort((a, b) => b.ajustado - a.ajustado || b.promedio - a.promedio ||
            b.mejor - a.mejor || a.jugador.localeCompare(b.jugador, 'es'));
    }

    // Récords de una sola línea: { valor, quienes: [{ jugador, torneo, fecha }] }
    function record(torneos, campo) {
        let valor = 0, quienes = [];
        torneos.forEach(t => t.tabla.forEach(l => {
            if (l[campo] > valor) { valor = l[campo]; quienes = []; }
            if (l[campo] === valor && valor > 0) quienes.push({ jugador: l.jugador, torneo: t.nombre, fecha: t.fecha });
        }));
        return { valor, quienes };
    }

    // ---------- Simulador ----------

    // Cómo tira cada uno, sacado de sus tiros reales:
    //   primera: chance de voltear 0..10 con los 10 pinos parados
    //   spare:   chance de cerrar cuando quedaron pinos
    //   abierto: qué parte de los que quedan voltea cuando no cierra
    // Con pocas líneas se tira al promedio del grupo (4 líneas fantasma, como
    // el ranking), y el grupo arranca de un jugador amateur típico.
    const AMATEUR = { primera: [3, 2, 3, 4, 6, 9, 14, 18, 17, 12, 12], spare: 0.3, abierto: 0.45 };

    function perfiles(torneos) {
        const nuevo = () => ({ primera: Array(11).fill(0), cierra: 0, intentos: 0, volteo: 0, podia: 0 });
        const grupo = nuevo(), por = {};
        torneos.forEach(t => t.tabla.forEach(l => {
            const p = por[l.jugador] || (por[l.jugador] = nuevo());
            [p, grupo].forEach(x => l.cuadros.forEach((c, i) => c.forEach((pinos, k) => {
                const antes = c.slice(0, k);
                if (pinosRecienArmados(antes)) { x.primera[pinos]++; return; }
                const parados = pinosEnPie(antes, i);
                x.intentos++;
                if (pinos === parados) x.cierra++;
                else { x.volteo += pinos; x.podia += parados - 1; }
            })));
        }));
        // Mezcla lo propio con `peso` tiros de la base
        const mezclar = (x, base, peso) => {
            const totalBase = suma(base.primera);
            const n = suma(x.primera);
            return {
                primera: x.primera.map((v, k) => (v + peso * base.primera[k] / totalBase) / (n + peso)),
                spare: (x.cierra + peso * base.spare) / (x.intentos + peso),
                abierto: (x.volteo + peso * base.abierto) / (x.podia + peso)
            };
        };
        const base = mezclar(grupo, AMATEUR, CUADROS);
        const salida = {};
        Object.keys(por).forEach(j => { salida[j] = mezclar(por[j], base, LINEAS_FANTASMA * CUADROS); });
        return salida;
    }

    function simularLinea(perfil, azar = Math.random) {
        const cuadros = lineaVacia();
        cuadros.forEach((cuadro, i) => {
            let parados;
            while ((parados = pinosEnPie(cuadro, i)) !== null) {
                if (pinosRecienArmados(cuadro)) {
                    let r = azar(), pinos = 0;
                    while (pinos < 10 && (r -= perfil.primera[pinos]) >= 0) pinos++;
                    cuadro.push(pinos);
                } else if (azar() < perfil.spare) {
                    cuadro.push(parados);
                } else {
                    let pinos = 0;
                    for (let k = 1; k < parados; k++) if (azar() < perfil.abierto) pinos++;
                    cuadro.push(pinos);
                }
            }
        });
        return cuadros;
    }

    raiz.Bowling = {
        CUADROS, LINEAS_FANTASMA,
        pinosEnPie, pinosRecienArmados, cuadroCompleto, lineaVacia, lineaCompleta,
        esStrike, esSpare, simbolos, aTexto, leerTexto,
        acumulados, puntaje, puntajeParcial,
        parsearArchivo, claveFecha, armarTorneos, conPuestos, resumirLinea,
        estadisticas, record, perfiles, simularLinea
    };
})(typeof globalThis !== 'undefined' ? globalThis : window);
