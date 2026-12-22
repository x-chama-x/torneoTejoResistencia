// =====================================================
// APP DE CARGA: BOWLING
// =====================================================
// Carga un torneo de bowling cuadro por cuadro. Pensada para que sea
// rápida: un strike es un toque, cualquier otro cuadro son dos, y la app
// pasa sola al cuadro que sigue. Los botones imposibles se apagan.
//
// Dos órdenes de carga:
//   - Por turno: el cuadro 1 de todos, después el 2... (mientras juegan)
//   - Por jugador: la línea entera de cada uno (copiando la pantalla del
//     lugar al terminar)
//
// Lo que se va cargando queda guardado en el celular en cada toque. A
// GitHub va todo junto, en un solo commit, cuando están todos los cuadros:
// un commit por cuadro haría publicar el sitio 80 veces.
//
// El puntaje y qué tiros son posibles salen de lib/bowling.js, lo mismo que
// usan el sitio y la API. Las utilidades (toast, storage, fechas, agregar
// jugador) son las de app.js.
// =====================================================

const API_BOWLING = urlDeporte('/api/bowling');
const STORAGE_BORRADOR = `${DEPORTE.prefijoStorage}-cargar-borrador`;

const bowling = {
    lineas: [],       // lo que ya está en GitHub: [{ torneo, fecha, jugador, cuadros }]
    // Torneo que se está cargando o corrigiendo:
    // { torneo, fecha, fechaEsperada, orden, cursor: { j, c }, deshacer: [],
    //   jugadores: [{ nombre, cuadros, anterior }], quitados: [{ nombre, anterior }] }
    // `anterior` es lo que hay guardado de ese jugador (null si es nuevo).
    borrador: null,
    elegidos: [],     // jugadores tildados al crear, en el orden en que tiran
    ocupado: false
};

const contBowling = () => document.getElementById('seccion-bowling');

async function iniciarBowling() {
    actualizarSubtitulo('Bowling · una línea por torneo');
    document.querySelector('header h1').firstChild.textContent = 'Cargar Torneos';
    document.querySelector('.footer-nota').innerHTML =
        'Cada torneo se commitea directo a <strong>master</strong> en GitHub.<br>El sitio se actualiza solo cuando Vercel redeploya.';
    bowling.borrador = leerStorage(STORAGE_BORRADOR, null);
    estado.jugadores = await cargarJugadores();
    if (bowling.borrador) renderCargaBowling();
    else await abrirInicioBowling();
}

function guardarBorrador() {
    guardarStorage(STORAGE_BORRADOR, bowling.borrador);
}

async function pedirBowling(metodo, cuerpo) {
    const res = await fetch(API_BOWLING, {
        method: metodo,
        cache: 'no-store',
        ...(cuerpo ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) } : {})
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
    bowling.lineas = data.lineas || [];
    // Los que ya jugaron al bowling también se ofrecen, aunque no estén en el tejo
    const nombres = new Set([...estado.jugadores, ...bowling.lineas.map(l => l.jugador)]);
    estado.jugadores = [...nombres].sort((a, b) => a.localeCompare(b, 'es'));
}

// =====================================================
// Inicio: torneo nuevo y los ya cargados
// =====================================================

async function abrirInicioBowling() {
    actualizarSubtitulo('Bowling · una línea por torneo');
    contBowling().innerHTML = '<div class="vacio-msg">Cargando...</div>';
    let error = null;
    try { await pedirBowling('GET'); } catch (err) { error = err.message; }
    renderInicioBowling(error);
}

function renderInicioBowling(error) {
    actualizarSubtitulo('Bowling · una línea por torneo');
    const torneos = Bowling.armarTorneos(bowling.lineas).reverse();

    contBowling().innerHTML = `
        <div class="card">
            <label>Nuevo torneo</label>
            <p class="hint" style="margin: 0 0 14px 0;">Elegí quiénes juegan y cargá cuadro por cuadro. El puntaje sale solo.</p>
            <button class="btn btn-primary" id="bw-nuevo">🎳 Crear torneo</button>
        </div>
        <div class="card">
            <label>Torneos cargados</label>
            ${error
                ? `<div class="vacio-msg">No se pudo cargar la lista: ${escaparHtml(error)}</div>
                   <button class="btn btn-secondary" id="bw-reintentar">↻ Reintentar</button>`
                : torneos.map((t, i) => `
                    <div class="hist-item">
                        <div class="hist-texto">${escaparHtml(t.nombre)}
                            <span class="hist-meta">${escaparHtml(t.fecha)} · 🏆 ${escaparHtml(t.campeones.join(' y '))} <span class="mk">${t.tabla[0].total}</span> · ${t.tabla.length} jugadores</span>
                        </div>
                        <div class="hist-acciones">
                            <button class="icon-btn" data-editar="${i}" title="Corregir">✏️</button>
                            <button class="icon-btn borrar" data-borrar="${i}" title="Borrar">🗑️</button>
                        </div>
                    </div>`).join('') || '<div class="vacio-msg">Todavía no hay torneos cargados</div>'}
        </div>`;

    document.getElementById('bw-nuevo').addEventListener('click', renderCrearBowling);
    if (error) document.getElementById('bw-reintentar').addEventListener('click', abrirInicioBowling);
    contBowling().querySelectorAll('[data-editar]').forEach(b =>
        b.addEventListener('click', () => corregirTorneoBowling(torneos[b.dataset.editar])));
    contBowling().querySelectorAll('[data-borrar]').forEach(b =>
        b.addEventListener('click', () => borrarTorneoBowling(torneos[b.dataset.borrar])));
}

function corregirTorneoBowling(t) {
    // En el orden del archivo (el de tiro), no en el de la tabla
    const jugadores = bowling.lineas.filter(l => l.torneo === t.nombre).map(l => {
        const linea = Bowling.leerTexto(l.cuadros);
        return { nombre: l.jugador, cuadros: linea.cuadros || Bowling.lineaVacia(), anterior: l.cuadros };
    });
    bowling.borrador = {
        torneo: t.nombre, fecha: t.fecha, fechaEsperada: t.fecha, orden: 'jugador',
        cursor: { j: 0, c: null }, deshacer: [], jugadores, quitados: []
    };
    guardarBorrador();
    renderCargaBowling();
}

async function borrarTorneoBowling(t) {
    if (bowling.ocupado) return;
    const cantidad = bowling.lineas.filter(l => l.torneo === t.nombre).length;
    if (!confirm(`¿Borrar "${t.nombre}"?\n\nSe borran las líneas de sus ${cantidad} jugadores.\n\nEsto no se puede deshacer.`)) return;
    bowling.ocupado = true;
    try {
        await pedirBowling('DELETE', { torneo: t.nombre, cantidad });
        mostrarToast(`🗑️ "${t.nombre}" borrado`, 'ok');
        renderInicioBowling();
    } catch (err) {
        mostrarToast(`No se pudo borrar: ${err.message}`, 'error');
    } finally {
        bowling.ocupado = false;
    }
}

// =====================================================
// Crear
// =====================================================

function renderCrearBowling() {
    bowling.elegidos = [];
    actualizarSubtitulo('Nuevo torneo');
    const previos = new Set(bowling.lineas.map(l => l.torneo)).size;

    contBowling().innerHTML = `
        <div class="card">
            <label>Jugadores <span id="bw-contador" style="color: var(--accent);"></span></label>
            <div class="chips" id="bw-chips"></div>
            <p class="hint">Tocalos en el orden en que tiran. Hasta ${DEPORTE.maxJugadores}. Si usan dos pistas, es un solo torneo.</p>
        </div>
        <div class="card">
            <label>Nombre</label>
            <input type="text" id="bw-nombre" maxlength="80">
            <label style="margin-top: 14px;">Fecha</label>
            <input type="date" id="bw-fecha">
        </div>
        <div class="btn-row" style="margin-bottom: 18px;">
            <button class="btn btn-secondary" id="bw-cancelar">Cancelar</button>
            <button class="btn btn-primary" id="bw-empezar">Empezar</button>
        </div>`;

    document.getElementById('bw-nombre').value = nombreSugerido(previos);
    document.getElementById('bw-fecha').value = hoyISO();
    document.getElementById('bw-cancelar').addEventListener('click', () => renderInicioBowling());
    document.getElementById('bw-empezar').addEventListener('click', empezarTorneoBowling);
    renderChipsBowling();
}

function renderChipsBowling() {
    const cont = document.getElementById('bw-chips');
    cont.innerHTML = estado.jugadores.map(n => {
        const i = bowling.elegidos.indexOf(n);
        return `<button class="chip${i >= 0 ? ' sel-1' : ''}" data-n="${escaparHtml(n)}">${i >= 0 ? `${i + 1}. ` : ''}${escaparHtml(n)}</button>`;
    }).join('') + '<button class="chip nuevo" id="bw-otro">+ Otro</button>';

    const alternar = n => {
        const i = bowling.elegidos.indexOf(n);
        if (i >= 0) bowling.elegidos.splice(i, 1);
        else if (bowling.elegidos.length < DEPORTE.maxJugadores) bowling.elegidos.push(n);
        else mostrarToast(`Hasta ${DEPORTE.maxJugadores} jugadores por torneo`, 'error');
        renderChipsBowling();
    };
    cont.querySelectorAll('[data-n]').forEach(b => b.addEventListener('click', () => alternar(b.dataset.n)));
    document.getElementById('bw-otro').addEventListener('click', () => {
        const nombre = agregarJugadorNuevo();
        if (nombre) alternar(nombre);
    });
    document.getElementById('bw-contador').textContent = `(${bowling.elegidos.length}/${DEPORTE.maxJugadores})`;
    document.getElementById('bw-empezar').disabled = bowling.elegidos.length === 0;
}

function empezarTorneoBowling() {
    const torneo = document.getElementById('bw-nombre').value.trim().replace(/\s+/g, ' ');
    const fecha = fechaDesdeInput('bw-fecha');
    if (!torneo || torneo.includes(',') || torneo.startsWith('#')) {
        mostrarToast(torneo ? 'El nombre no puede tener comas ni empezar con #' : 'Ponele un nombre al torneo', 'error');
        return;
    }

    // Mismo nombre y misma fecha: otro celular ya subió su parte (dos pistas)
    const existentes = bowling.lineas.filter(l => l.torneo === torneo);
    if (existentes.length) {
        const repetido = bowling.elegidos.find(n => existentes.some(l => l.jugador === n));
        if (existentes[0].fecha !== fecha) {
            mostrarToast('Ya existe un torneo con ese nombre', 'error');
            return;
        }
        if (repetido) {
            mostrarToast(`${repetido} ya está cargado en ese torneo`, 'error');
            return;
        }
        if (existentes.length + bowling.elegidos.length > DEPORTE.maxJugadores) {
            mostrarToast(`Ese torneo pasaría de ${DEPORTE.maxJugadores} jugadores`, 'error');
            return;
        }
        if (!confirm(`"${torneo}" ya tiene ${existentes.length} jugadores cargados.\n\n¿Sumar a estos al mismo torneo?`)) return;
    }

    bowling.borrador = {
        torneo, fecha, fechaEsperada: fecha, orden: 'turno', cursor: { j: 0, c: 0 }, deshacer: [], quitados: [],
        jugadores: bowling.elegidos.map(nombre => ({ nombre, cuadros: Bowling.lineaVacia(), anterior: null }))
    };
    guardarBorrador();
    renderCargaBowling();
}

// =====================================================
// Cargar cuadros
// =====================================================

// El primer cuadro sin completar, según el orden elegido, o null si no falta.
function proximoCuadro(b) {
    const falta = (j, c) => !Bowling.cuadroCompleto(b.jugadores[j].cuadros[c], c);
    const J = b.jugadores.length, C = Bowling.CUADROS;
    for (let k = 0; k < J * C; k++) {
        const [j, c] = b.orden === 'turno' ? [k % J, Math.floor(k / J)] : [Math.floor(k / C), k % C];
        if (falta(j, c)) return { j, c };
    }
    return null;
}

const primeroSinCompletar = jugador => {
    const c = jugador.cuadros.findIndex((x, i) => !Bowling.cuadroCompleto(x, i));
    return c < 0 ? null : c;
};

function anotarTiro(pinos) {
    const b = bowling.borrador;
    const { j, c } = b.cursor;
    const cuadros = b.jugadores[j].cuadros;
    if (c === null || Bowling.cuadroCompleto(cuadros[c], c)) return;
    recordarParaDeshacer();
    cuadros[c] = [...cuadros[c], pinos];
    if (Bowling.cuadroCompleto(cuadros[c], c)) b.cursor = proximoCuadro(b) || { j, c: null };
    guardarBorrador();
    renderCargaBowling();
}

function recordarParaDeshacer() {
    const b = bowling.borrador;
    const { j, c } = b.cursor;
    b.deshacer.push({ j, c, cuadro: b.jugadores[j].cuadros[c] });
    if (b.deshacer.length > 200) b.deshacer.shift();
}

function deshacerTiro() {
    const b = bowling.borrador;
    const ultimo = b.deshacer.pop();
    if (!ultimo) return;
    b.jugadores[ultimo.j].cuadros[ultimo.c] = ultimo.cuadro;
    // Si vuelve un cuadro entero (se había vaciado para corregirlo), no queda
    // nada por tirar ahí: se sigue con el próximo que falte
    b.cursor = Bowling.cuadroCompleto(ultimo.cuadro, ultimo.c)
        ? proximoCuadro(b) || { j: ultimo.j, c: null }
        : { j: ultimo.j, c: ultimo.c };
    guardarBorrador();
    renderCargaBowling();
}

// Tocar un cuadro ya cargado lo vacía para cargarlo de nuevo (se puede
// deshacer). Los demás cuadros no se tocan.
function irAlCuadro(c) {
    const b = bowling.borrador;
    b.cursor = { j: b.cursor.j, c };
    if (b.jugadores[b.cursor.j].cuadros[c].length) {
        recordarParaDeshacer();
        b.jugadores[b.cursor.j].cuadros[c] = [];
        mostrarToast(`Cuadro ${c + 1}: cargalo de nuevo`);
    }
    guardarBorrador();
    renderCargaBowling();
}

function renderCargaBowling() {
    const b = bowling.borrador;
    const { j, c } = b.cursor;
    const actual = b.jugadores[j];
    const cuadro = c === null ? null : actual.cuadros[c];
    const parados = cuadro ? Bowling.pinosEnPie(cuadro, c) : null;
    const armados = cuadro && Bowling.pinosRecienArmados(cuadro);
    const acumulados = Bowling.acumulados(actual.cuadros);
    const faltan = b.jugadores.reduce((n, x) =>
        n + x.cuadros.filter((q, i) => !Bowling.cuadroCompleto(q, i)).length, 0);
    const corrigiendo = b.jugadores.some(x => x.anterior !== null) || b.quitados.length > 0;

    actualizarSubtitulo(b.torneo);
    contBowling().innerHTML = `
        <div class="filtro-row">
            <button class="filtro-btn${b.orden === 'turno' ? ' active' : ''}" data-orden="turno">Por turno</button>
            <button class="filtro-btn${b.orden === 'jugador' ? ' active' : ''}" data-orden="jugador">Por jugador</button>
        </div>

        <div class="card">
            <div class="bw-titulo">
                <strong>${escaparHtml(actual.nombre)}</strong>
                <span>${c === null ? 'Línea completa' : `Cuadro ${c + 1} · tiro ${cuadro.length + 1}`}</span>
            </div>
            <div class="bw-cuadros">${actual.cuadros.map((q, i) => `
                <button class="bw-cuadro${i === c ? ' actual' : ''}" data-cuadro="${i}" aria-label="Cuadro ${i + 1}">
                    <span class="tiros">${Bowling.simbolos(q).join('')}</span>
                    <span class="suma">${acumulados[i] === null ? '' : acumulados[i]}</span>
                </button>`).join('')}
            </div>
            ${c === null
                ? '<p class="hint" style="text-align: center;">Para corregir, tocá un cuadro.</p>'
                : `<div class="bw-teclas">
                    <button class="bw-tecla todos" data-pinos="${parados}">${armados ? 'X · Strike' : `/ · Spare (${parados})`}</button>
                    ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n =>
                        `<button class="bw-tecla" data-pinos="${n}"${n >= parados ? ' disabled' : ''}>${n === 0 ? '–' : n}</button>`).join('')}
                </div>`}
            <button class="btn btn-secondary" id="bw-deshacer" style="margin-top: 10px; padding: 11px;"${b.deshacer.length ? '' : ' disabled'}>↶ Deshacer</button>
        </div>

        <div class="card">
            <label>Jugadores · comparalos con la pantalla del lugar</label>
            <div class="bw-jugadores">${b.jugadores.map((x, i) => {
                const hechos = x.cuadros.filter((q, k) => Bowling.cuadroCompleto(q, k)).length;
                const listo = hechos === Bowling.CUADROS;
                return `<button class="bw-jugador${i === j ? ' actual' : ''}${listo ? ' listo' : ''}" data-jugador-bw="${i}">
                    <span class="nombre">${escaparHtml(x.nombre)}</span>
                    <span class="van">${listo ? '✓' : `${hechos}/10`}</span>
                    <span>${Bowling.puntajeParcial(x.cuadros)}</span></button>`;
            }).join('')}</div>
            <div class="btn-row" style="margin-top: 10px;">
                <button class="btn btn-secondary" id="bw-sumar" style="padding: 10px; font-size: 0.85rem;">+ Sumar jugador</button>
                <button class="btn btn-secondary" id="bw-quitar" style="padding: 10px; font-size: 0.85rem;">Quitar a ${escaparHtml(actual.nombre)}</button>
            </div>
            <div class="chips" id="bw-sumar-chips" style="margin-top: 10px;"></div>
        </div>

        <div class="card">
            <label>Fecha</label>
            <input type="date" id="bw-fecha" value="${fechaAISO(b.fecha)}">
        </div>

        <div class="btn-row" style="margin-bottom: 18px;">
            <button class="btn btn-secondary" id="bw-descartar">Descartar</button>
            <button class="btn btn-success" id="bw-subir"${faltan || bowling.ocupado ? ' disabled' : ''}>${
                bowling.ocupado ? 'Subiendo...' : faltan ? `Faltan ${faltan} cuadros` : corrigiendo ? 'Guardar cambios' : 'Subir torneo'}</button>
        </div>`;

    const cont = contBowling();
    const alTocar = (id, f) => document.getElementById(id).addEventListener('click', f);
    cont.querySelectorAll('[data-pinos]').forEach(x => x.addEventListener('click', () => anotarTiro(Number(x.dataset.pinos))));
    cont.querySelectorAll('[data-cuadro]').forEach(x => x.addEventListener('click', () => irAlCuadro(Number(x.dataset.cuadro))));
    cont.querySelectorAll('[data-jugador-bw]').forEach(x => x.addEventListener('click', () => {
        const i = Number(x.dataset.jugadorBw);
        b.cursor = { j: i, c: primeroSinCompletar(b.jugadores[i]) };
        guardarBorrador();
        renderCargaBowling();
    }));
    cont.querySelectorAll('[data-orden]').forEach(x => x.addEventListener('click', () => {
        b.orden = x.dataset.orden;
        b.cursor = proximoCuadro(b) || b.cursor;
        guardarBorrador();
        renderCargaBowling();
    }));
    document.getElementById('bw-fecha').addEventListener('change', () => {
        b.fecha = fechaDesdeInput('bw-fecha');
        guardarBorrador();
    });
    alTocar('bw-deshacer', deshacerTiro);
    alTocar('bw-sumar', mostrarParaSumar);
    alTocar('bw-quitar', quitarJugadorBowling);
    alTocar('bw-descartar', descartarBorrador);
    alTocar('bw-subir', subirTorneoBowling);
}

function mostrarParaSumar() {
    const b = bowling.borrador;
    if (b.jugadores.length >= DEPORTE.maxJugadores) {
        mostrarToast(`Hasta ${DEPORTE.maxJugadores} jugadores por torneo`, 'error');
        return;
    }
    const cont = document.getElementById('bw-sumar-chips');
    const libres = estado.jugadores.filter(n => !b.jugadores.some(x => x.nombre === n));
    cont.innerHTML = libres.map(n => `<button class="chip" data-n="${escaparHtml(n)}">${escaparHtml(n)}</button>`).join('') +
        '<button class="chip nuevo" id="bw-otro">+ Otro</button>';
    const sumar = nombre => {
        // Si se lo había quitado en esta misma corrección, vuelve con lo que tenía
        const quitado = b.quitados.find(q => q.nombre === nombre);
        b.quitados = b.quitados.filter(q => q !== quitado);
        b.jugadores.push(quitado
            ? { nombre, cuadros: Bowling.leerTexto(quitado.anterior).cuadros || Bowling.lineaVacia(), anterior: quitado.anterior }
            : { nombre, cuadros: Bowling.lineaVacia(), anterior: null });
        const j = b.jugadores.length - 1;
        b.cursor = { j, c: primeroSinCompletar(b.jugadores[j]) };
        guardarBorrador();
        renderCargaBowling();
    };
    cont.querySelectorAll('[data-n]').forEach(x => x.addEventListener('click', () => sumar(x.dataset.n)));
    document.getElementById('bw-otro').addEventListener('click', () => {
        const nombre = agregarJugadorNuevo();
        if (nombre) sumar(nombre);
    });
}

// Para el que se fue antes de terminar (una línea incompleta no se sube) o
// el que se eligió por error.
function quitarJugadorBowling() {
    const b = bowling.borrador;
    const { nombre, anterior } = b.jugadores[b.cursor.j];
    if (b.jugadores.length === 1) {
        mostrarToast('Es el único jugador: usá Descartar, o Borrar desde la lista', 'error');
        return;
    }
    if (!confirm(`¿Quitar a ${nombre} de este torneo?\n\nSe pierde lo cargado de su línea.`)) return;
    b.jugadores.splice(b.cursor.j, 1);
    if (anterior !== null) b.quitados.push({ nombre, anterior });
    b.deshacer = []; // apuntan a jugadores por posición, y las posiciones cambiaron
    b.cursor = proximoCuadro(b) || { j: 0, c: null };
    guardarBorrador();
    renderCargaBowling();
}

function descartarBorrador() {
    if (bowling.ocupado) return;
    if (!confirm('¿Descartar lo que cargaste en este celular?\n\nLo que ya está subido no se toca.')) return;
    bowling.borrador = null;
    guardarBorrador();
    abrirInicioBowling();
}

async function subirTorneoBowling() {
    const b = bowling.borrador;
    if (bowling.ocupado || !b.jugadores.every(x => Bowling.lineaCompleta(x.cuadros))) return;

    bowling.ocupado = true;
    renderCargaBowling();
    try {
        await pedirBowling('PUT', {
            torneo: b.torneo,
            fecha: b.fecha,
            // Un torneo nuevo no tiene fecha guardada que comparar
            fechaEsperada: b.jugadores.some(x => x.anterior !== null) || b.quitados.length ? b.fechaEsperada : b.fecha,
            jugadores: [
                ...b.jugadores.map(x => ({ jugador: x.nombre, cuadros: Bowling.aTexto(x.cuadros), anterior: x.anterior })),
                ...b.quitados.map(x => ({ jugador: x.nombre, cuadros: null, anterior: x.anterior }))
            ]
        });
        bowling.ocupado = false;
        bowling.borrador = null;
        guardarBorrador();
        const t = Bowling.armarTorneos(bowling.lineas).find(x => x.nombre === b.torneo);
        mostrarToast(t ? `🏆 ${t.campeones.join(' y ')}: ${t.tabla[0].total}` : 'Torneo subido', 'ok');
        renderInicioBowling();
    } catch (err) {
        // El borrador sigue en el celular: se puede volver a intentar
        bowling.ocupado = false;
        renderCargaBowling();
        mostrarToast(`No se pudo subir: ${err.message}`, 'error');
    }
}
