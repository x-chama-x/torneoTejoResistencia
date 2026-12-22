// =====================================================
// BOWLING: las páginas del sitio
// =====================================================
// Inicio, Torneos, Estadísticas y Simulador del bowling. Cada página trae
// un contenedor vacío (#bowling-inicio, #bowling-torneo, ...) y acá se
// llena el que esté. En los otros deportes este archivo no hace nada.
//
// Las cuentas no están acá: viven en lib/bowling.js, que comparten la app
// y la API.
// =====================================================

(function () {
    if (DEPORTE.tipo !== 'lineas') return;
    const B = Bowling;

    const PASADAS = 10000; // torneos que juega el simulador
    const MEDALLAS = { 1: '🥇', 2: '🥈', 3: '🥉' };
    const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

    const $ = id => document.getElementById(id);
    const esc = s => String(s).replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
    const jugador = (nombre, op) => conEscudo(esc(nombre), op);
    const uno = n => n.toFixed(1).replace('.', ',');
    const pct = n => `${Math.round(n * 100)}%`;
    const vacio = texto => `<p class="bowling-vacio">${texto}</p>`;

    function mesAnio(fecha) {
        const [, m, a] = String(fecha).split('/').map(Number);
        return MESES[m - 1] ? `${MESES[m - 1]} ${a}` : 'Desc.';
    }

    // columnas: [[titulo, explicación], ...]; filas: [[celda, ...], ...]
    function tabla(columnas, filas, clase = '') {
        return `
            <div class="table-responsive">
                <table class="ranking-table bowling-tabla ${clase}">
                    <thead><tr>${columnas.map(([t, ayuda]) =>
                        `<th${ayuda ? ` title="${ayuda}"` : ''}>${t}</th>`).join('')}</tr></thead>
                    <tbody>${filas.map(f => `<tr>${f.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>
                </table>
            </div>`;
    }

    function tablaDelTorneo(lineas) {
        return tabla(
            [['#'], ['Jugador'], ['X', 'Cuadros con strike'], ['/', 'Cuadros con spare'],
                ['Ab.', 'Cuadros abiertos: ni strike ni spare'], ['Puntaje']],
            lineas.map(l => [
                MEDALLAS[l.puesto] || l.puesto,
                jugador(l.jugador, { negrita: true }),
                l.strikes, l.spares, l.abiertos,
                `<strong>${l.total}</strong>`
            ]), 'con-puesto');
    }

    // La planilla de un jugador, como la pantalla del bowling
    function planilla(l) {
        return `
            <div class="planilla">
                <div class="planilla-titulo">${jugador(l.jugador, { negrita: true })}<strong>${l.total}</strong></div>
                <div class="planilla-cuadros">${l.cuadros.map((c, i) => `
                    <div class="planilla-cuadro${B.esStrike(c) ? ' es-strike' : B.esSpare(c) ? ' es-spare' : ''}">
                        <span class="planilla-numero">${i + 1}</span>
                        <span class="planilla-tiros">${B.simbolos(c).join(' ')}</span>
                        <span class="planilla-suma">${l.acumulados[i]}</span>
                    </div>`).join('')}
                </div>
            </div>`;
    }

    const planillas = lineas => `<div class="planillas">${lineas.map(planilla).join('')}</div>`;

    // =====================================================
    // Inicio
    // =====================================================

    function pintarInicio(cont, torneos) {
        const ranking = B.estadisticas(torneos);
        const ultimo = torneos[torneos.length - 1];
        const sinDatos = vacio('Todavía no hay torneos cargados.');

        const records = [
            ['Mejor línea', 'total'],
            ['Más cuadros con strike', 'strikes'],
            ['Más strikes seguidos', 'rachaStrikes'],
            ['Más spares', 'spares']
        ].map(([titulo, campo]) => [titulo, B.record(torneos, campo)]).filter(([, r]) => r.valor > 0);

        cont.innerHTML = `
            <div class="bowling-grilla">
                <section>
                    <h2>${textoDeporte('Ranking FIFA {nombreFifa}')}</h2>
                    ${ultimo ? `<p class="bowling-nota">Actualizado al día ${esc(ultimo.fecha)}</p>` : ''}
                    ${ranking.length ? tabla(
                        [['#'], ['Jugador'], ['PROM*', 'Promedio ajustado: es el que ordena'], ['PROM', 'Promedio real'],
                            ['PJ', 'Torneos jugados'], ['🏆', 'Títulos']],
                        ranking.map((s, i) => [
                            i + 1, jugador(s.jugador, { negrita: true }), `<strong>${uno(s.ajustado)}</strong>`,
                            uno(s.promedio), s.pj, s.titulos
                        ])) + '<p class="bowling-nota">* Ajustado: arranca cerca del promedio del grupo y se acerca al tuyo a medida que jugás más torneos.</p>'
                    : sinDatos}
                </section>
                <section>
                    <h2>Último torneo</h2>
                    ${ultimo ? `
                        <p class="bowling-nota">${esc(ultimo.nombre)} · ${esc(ultimo.fecha)}</p>
                        ${tablaDelTorneo(ultimo.tabla)}
                        <a class="btn-calendario" href="${urlDeporte('torneos.html')}">Ver las planillas →</a>`
                    : sinDatos}
                </section>
                <section>
                    <h2>Historial de campeones</h2>
                    ${torneos.length ? tabla(
                        [['Año/Mes'], ['Campeón'], ['Puntaje']],
                        torneos.slice().reverse().map(t => [
                            mesAnio(t.fecha),
                            `<div class="bowling-varios">${t.campeones.map(c => jugador(c, { negrita: true })).join('')}</div>`,
                            t.tabla[0].total
                        ])) : sinDatos}
                </section>
                <section>
                    <h2>Récords</h2>
                    ${records.length ? tabla(
                        [['Récord'], ['Marca'], ['Quién']],
                        records.map(([titulo, r]) => {
                            const nombres = [...new Set(r.quienes.map(q => q.jugador))];
                            return [titulo, `<strong>${r.valor}</strong>`,
                                `<div class="bowling-varios">${nombres.map(n => jugador(n)).join('')}</div>`];
                        })) : sinDatos}
                </section>
                <section id="bowling-cumples"></section>
            </div>`;

        // Los cumpleaños son los mismos: se trae el bloque del inicio
        const cumples = $('cumpleanos-block');
        if (cumples) $('bowling-cumples').appendChild(cumples);
    }

    // =====================================================
    // Torneos
    // =====================================================

    function pintarTorneos(cont, torneos) {
        const selector = $('torneo-selector');
        if (torneos.length === 0) {
            selector.innerHTML = vacio('Todavía no hay torneos cargados.');
            return;
        }

        const mostrar = t => {
            $('titulo-torneo').textContent = t.nombre;
            const varios = t.campeones.length > 1;
            cont.innerHTML = `
                <p class="bowling-campeon">🏆 ${varios ? 'Campeones' : 'Campeón'}:
                    ${t.campeones.map(c => jugador(c, { negrita: true })).join(' y ')}
                    <span>· ${t.tabla[0].total} puntos · ${esc(t.fecha)}</span></p>
                <div class="bowling-angosto">${tablaDelTorneo(t.tabla)}</div>
                <h2>Planillas</h2>
                ${planillas(t.tabla)}`;
        };

        const pedido = new URLSearchParams(window.location.search).get('t');
        const inicial = torneos.find(t => t.nombre === pedido) || torneos[torneos.length - 1];
        const corto = n => n.toLowerCase().endsWith(DEPORTE.sufijoTorneo)
            ? n.slice(0, -DEPORTE.sufijoTorneo.length).trim() || n : n;

        selector.innerHTML = torneos.map((t, i) =>
            `<button class="torneo-btn${t === inicial ? ' active' : ''}" data-i="${i}">${esc(corto(t.nombre))}</button>`).join('');
        selector.querySelectorAll('.torneo-btn').forEach(btn => btn.addEventListener('click', () => {
            selector.querySelectorAll('.torneo-btn').forEach(b => b.classList.toggle('active', b === btn));
            const t = torneos[btn.dataset.i];
            mostrar(t);
            const url = new URL(window.location);
            url.searchParams.set('t', t.nombre);
            history.replaceState(null, '', url);
        }));
        mostrar(inicial);
    }

    // =====================================================
    // Estadísticas
    // =====================================================

    function pintarEstadisticas(cont, torneos) {
        const stats = B.estadisticas(torneos);
        if (stats.length === 0) {
            cont.innerHTML = vacio('Todavía no hay torneos cargados.');
            return;
        }
        const nombre = s => jugador(s.jugador, { negrita: true });
        const porStrikes = stats.slice().sort((a, b) => b.pctStrikes - a.pctStrikes || b.pctSpares - a.pctSpares);

        cont.innerHTML = `
            <div class="bowling-grilla">
                <section>
                    <h2>Puntajes</h2>
                    ${tabla(
                        [['#'], ['Jugador'], ['PJ', 'Torneos jugados'], ['PROM', 'Promedio real'], ['Mejor'], ['Peor'],
                            ['🏆', 'Títulos'], ['Pod.', 'Podios: veces entre los 3 primeros']],
                        stats.map((s, i) => [i + 1, nombre(s), s.pj, `<strong>${uno(s.promedio)}</strong>`,
                            s.mejor, s.peor, s.titulos, s.podios]))}
                    <p class="bowling-nota">En el orden del ranking (promedio ajustado).</p>
                </section>
                <section>
                    <h2>Tiros</h2>
                    ${tabla(
                        [['#'], ['Jugador'], ['% X', 'De cada 100 cuadros, cuántos fueron strike'],
                            ['% /', 'De los cuadros sin strike, cuántos cerró con spare'],
                            ['Ab.', 'Cuadros abiertos por línea: ni strike ni spare'],
                            ['Racha', 'Más strikes seguidos en una línea']],
                        porStrikes.map((s, i) => [i + 1, nombre(s), `<strong>${pct(s.pctStrikes)}</strong>`,
                            pct(s.pctSpares), uno(s.abiertos / s.pj), s.rachaStrikes]))}
                    <p class="bowling-nota">% X: cuadros con strike. % /: de los que no fueron strike, cuántos cerró.
                        Ab.: cuadros abiertos por línea. Racha: más strikes seguidos.</p>
                </section>
            </div>`;
    }

    // =====================================================
    // Simulador
    // =====================================================

    function pintarSimulador(cont, torneos) {
        const nombres = B.estadisticas(torneos).map(s => s.jugador);
        if (nombres.length < 2) {
            cont.innerHTML = vacio('Cuando se cargue el primer torneo, acá aparecen los jugadores.');
            return;
        }
        const perfiles = B.perfiles(torneos);
        const pocos = torneos.length < 4;

        cont.innerHTML = `
            <p class="bowling-nota">Elegí de 2 a ${DEPORTE.maxJugadores} jugadores. Cada línea se juega tiro por tiro,
                según los strikes, los spares y los pinos que viene haciendo cada uno.
                ${pocos ? '<strong>Con pocos torneos cargados todos salen parecidos: se va afinando solo.</strong>' : ''}</p>
            <div class="player-list bowling-elegir">${nombres.map((n, i) => `
                <label class="player-label"><input type="checkbox" value="${esc(n)}"${i < DEPORTE.maxJugadores ? ' checked' : ''}>
                    <span class="player-name-text">${jugador(n)}</span></label>`).join('')}</div>
            <div class="controls">
                <button id="bowling-sim-uno">🎳 Simular torneo</button>
                <button id="bowling-sim-muchos">📊 Simular 10K (chances)</button>
            </div>
            <div id="bowling-sim-resultado"></div>`;

        const checks = [...cont.querySelectorAll('input[type="checkbox"]')];
        const elegidos = () => checks.filter(c => c.checked).map(c => c.value);
        const actualizar = () => {
            const n = elegidos().length;
            checks.forEach(c => { c.disabled = !c.checked && n >= DEPORTE.maxJugadores; });
            $('bowling-sim-uno').disabled = $('bowling-sim-muchos').disabled = n < 2;
        };
        checks.forEach(c => c.addEventListener('change', actualizar));
        actualizar();

        $('bowling-sim-uno').addEventListener('click', () => {
            const lineas = B.conPuestos(elegidos().map(n => B.resumirLinea(n, B.simularLinea(perfiles[n]))));
            const campeones = lineas.filter(l => l.puesto === 1);
            $('bowling-sim-resultado').innerHTML = `
                <p class="bowling-campeon">🏆 ${campeones.map(l => jugador(l.jugador, { negrita: true })).join(' y ')}
                    <span>· ${lineas[0].total} puntos (simulado)</span></p>
                <div class="bowling-angosto">${tablaDelTorneo(lineas)}</div>
                <h2>Planillas</h2>${planillas(lineas)}`;
        });

        $('bowling-sim-muchos').addEventListener('click', () => {
            const cuenta = elegidos().map(nombre => ({ nombre, titulos: 0, puntajes: [] }));
            for (let k = 0; k < PASADAS; k++) {
                let mejor = -1;
                cuenta.forEach(c => {
                    const p = B.puntaje(B.simularLinea(perfiles[c.nombre]));
                    c.puntajes.push(p);
                    if (p > mejor) mejor = p;
                });
                cuenta.forEach(c => { if (c.puntajes[k] === mejor) c.titulos++; });
            }
            cuenta.forEach(c => {
                c.promedio = c.puntajes.reduce((a, b) => a + b, 0) / PASADAS;
                c.puntajes.sort((a, b) => a - b);
            });
            cuenta.sort((a, b) => b.titulos - a.titulos);
            $('bowling-sim-resultado').innerHTML = `
                <h2>Chances en ${PASADAS.toLocaleString('es-AR')} torneos</h2>
                <div class="bowling-angosto">${tabla(
                    [['#'], ['Jugador'], ['Campeón'], ['Puntaje', 'Puntaje promedio'], ['Lo normal', '8 de cada 10 líneas caen acá']],
                    cuenta.map((c, i) => [i + 1, jugador(c.nombre, { negrita: true }),
                        `<strong>${uno(c.titulos / PASADAS * 100)}%</strong>`, Math.round(c.promedio),
                        `${c.puntajes[PASADAS * 0.1]} a ${c.puntajes[PASADAS * 0.9]}`]))}
                <p class="bowling-nota">"Lo normal": 8 de cada 10 líneas caen en ese rango. Las chances pueden sumar
                    un poco más de 100%, porque un empate cuenta como título para todos los empatados.</p></div>`;
        });
    }

    // =====================================================
    // Arranque
    // =====================================================

    const PAGINAS = {
        'bowling-inicio': pintarInicio,
        'bowling-torneo': pintarTorneos,
        'bowling-estadisticas': pintarEstadisticas,
        'bowling-simulador': pintarSimulador
    };

    document.addEventListener('DOMContentLoaded', async () => {
        const id = Object.keys(PAGINAS).find($);
        if (!id) return;
        try {
            const res = await fetch(DEPORTE.archivoPartidos, { cache: 'no-store' });
            if (!res.ok) throw new Error(`status ${res.status}`);
            PAGINAS[id]($(id), B.armarTorneos(B.parsearArchivo(await res.text())));
        } catch (err) {
            console.error('Error cargando el bowling:', err);
            $(id).innerHTML = vacio('No se pudieron cargar los torneos. Probá recargar la página.');
        }
    });
})();
