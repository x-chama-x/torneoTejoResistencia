// =====================================================
// API: Bowling (torneos de una línea, cuadro por cuadro)
// =====================================================
//   GET    /api/bowling?deporte=bowling  -> { lineas: [{ torneo, fecha, jugador, cuadros }] }
//   PUT    /api/bowling?deporte=bowling  -> carga o corrige un torneo:
//          { torneo, fecha, fechaEsperada, jugadores: [{ jugador, cuadros, anterior }] }
//   DELETE /api/bowling?deporte=bowling  -> borra un torneo: { torneo, cantidad }
//
// El PUT toca SOLO a los jugadores que vienen: con dos pistas, dos
// celulares pueden cargar cada uno a los suyos en el mismo torneo.
// `cuadros` es la línea completa ("X 7/ 9- ..."); null saca al jugador.
//
// `anterior` es lo que la app cree que hay guardado (null = nada). Si no
// coincide, alguien lo cambió en el medio y se devuelve 409 sin tocar nada:
// la misma red de seguridad que "lineaEsperada" en api/partidos.js.
//
// Todo el torneo va en UN commit (y no uno por cuadro): cada commit a
// master hace que Vercel publique de nuevo, y hay un tope por día.
//
// El puntaje no se guarda: se calcula de los cuadros (lib/bowling.js).
// =====================================================

import {
    getConfig,
    obtenerArchivoActual,
    editarArchivoConReintentos,
    limpiarCampo,
    errorHttp
} from '../lib/github.js';
import { deporteDelPedido, prefijoCommit } from '../lib/deportes.js';
import '../lib/bowling.js'; // deja todo en globalThis.Bowling

const { parsearArchivo, leerTexto, aTexto, armarTorneos } = globalThis.Bowling;

const normalizarFinal = contenido => contenido.replace(/\s*$/, '') + '\n';
const armarRenglon = f => [f.torneo, f.fecha, f.jugador, f.cuadros].join(',');

function validarNombre(valor, que) {
    const nombre = limpiarCampo(valor);
    if (!nombre) throw errorHttp(400, `Falta ${que}`);
    // Un renglón que empieza con # es un comentario: se perdería
    if (nombre.startsWith('#')) throw errorHttp(400, `${que} no puede empezar con #`);
    if (nombre.length > 80) throw errorHttp(400, `${que} es demasiado largo`);
    return nombre;
}

function validarFecha(valor) {
    const fecha = String(valor ?? '').trim();
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(fecha);
    const d = m && new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
    if (!d || d.getUTCDate() !== +m[1] || d.getUTCMonth() !== +m[2] - 1) {
        throw errorHttp(400, 'Fecha inválida: tiene que ser D/M/AAAA');
    }
    return fecha;
}

function validarPedido(body, deporte) {
    const torneo = validarNombre(body.torneo, 'El nombre del torneo');
    if (torneo.toLowerCase() === 'torneo') throw errorHttp(400, 'Ponele otro nombre al torneo');
    const fecha = validarFecha(body.fecha);
    if (!Array.isArray(body.jugadores) || body.jugadores.length === 0) {
        throw errorHttp(400, 'Faltan los jugadores');
    }
    const vistos = new Set();
    const jugadores = body.jugadores.map(j => {
        const jugador = validarNombre(j && j.jugador, 'El nombre del jugador');
        const clave = jugador.toLowerCase();
        if (vistos.has(clave)) throw errorHttp(400, `${jugador} está repetido`);
        vistos.add(clave);

        let cuadros = null;
        if (j.cuadros !== null) {
            const linea = leerTexto(j.cuadros);
            if (linea.error) throw errorHttp(400, `${jugador}: ${linea.error}`);
            cuadros = aTexto(linea.cuadros);
        }
        return { jugador, cuadros, anterior: j.anterior ?? null };
    });
    if (jugadores.filter(j => j.cuadros).length > deporte.maxJugadores) {
        throw errorHttp(400, `Hasta ${deporte.maxJugadores} jugadores por torneo`);
    }
    return { torneo, fecha, fechaEsperada: body.fechaEsperada || fecha, jugadores };
}

// Aplica el pedido sobre el contenido del archivo y devuelve el nuevo.
function aplicarPedido(contenido, pedido, deporte) {
    const { torneo, fecha, fechaEsperada, jugadores } = pedido;
    const renglones = normalizarFinal(contenido).split('\n');
    renglones.pop(); // el vacío del final

    const filas = parsearArchivo(contenido).filter(f => f.torneo === torneo);
    const cambio = 'El torneo cambió desde que lo abriste. Actualizá la lista y probá de nuevo.';
    if (filas.some(f => f.fecha !== fechaEsperada && f.fecha !== fecha)) {
        throw errorHttp(409, `Ya hay un torneo "${torneo}" con otra fecha. ${cambio}`);
    }

    const sacar = new Set();
    const nuevas = [];
    filas.forEach(f => { f.fecha = fecha; });
    jugadores.forEach(j => {
        const fila = filas.find(f => f.jugador.toLowerCase() === j.jugador.toLowerCase());
        const actual = fila ? fila.cuadros : null;
        // Si ya está como se pide, es un reintento: no es un conflicto
        if (actual !== j.anterior && actual !== j.cuadros) {
            throw errorHttp(409, j.anterior === null
                ? `${j.jugador} ya está cargado en ese torneo. ${cambio}`
                : cambio);
        }
        if (fila && j.cuadros === null) sacar.add(fila.indice);
        else if (fila) fila.cuadros = j.cuadros;
        else if (j.cuadros !== null) nuevas.push({ torneo, fecha, jugador: j.jugador, cuadros: j.cuadros });
    });

    const total = filas.length - sacar.size + nuevas.length;
    if (total > deporte.maxJugadores) {
        throw errorHttp(400, `Hasta ${deporte.maxJugadores} jugadores por torneo (quedarían ${total})`);
    }

    const ultima = filas.length ? filas[filas.length - 1].indice : renglones.length - 1;
    const salida = [];
    renglones.forEach((r, i) => {
        const fila = filas.find(f => f.indice === i);
        if (!sacar.has(i)) salida.push(fila ? armarRenglon(fila) : r);
        if (i === ultima) nuevas.forEach(n => salida.push(armarRenglon(n)));
    });
    return { contenidoNuevo: normalizarFinal(salida.join('\n')), nuevo: filas.length === 0 };
}

function mensajeDelTorneo(contenido, nombre, nuevo) {
    const t = armarTorneos(parsearArchivo(contenido)).find(x => x.nombre === nombre);
    const quien = t ? ` (${t.campeones.join(' y ')} ${t.tabla[0].total})` : '';
    return `${nuevo ? 'Torneo' : 'Actualizar torneo'}: ${nombre}${quien}`;
}

export default async function handler(req, res) {
    const config = getConfig();
    if (!config.token) {
        return res.status(500).json({
            error: 'Falta configurar la variable de entorno GITHUB_TOKEN en Vercel'
        });
    }

    try {
        const deporte = deporteDelPedido(req, 'lineas');
        config.archivoPartidos = deporte.archivoPartidos;
        const listar = contenido => parsearArchivo(contenido).map(({ indice, ...f }) => f);

        if (req.method === 'GET') {
            const { contenido } = await obtenerArchivoActual(config);
            return res.status(200).json({ lineas: listar(contenido) });
        }

        if (req.method === 'PUT') {
            const pedido = validarPedido(req.body || {}, deporte);
            const { meta } = await editarArchivoConReintentos(
                config,
                contenido => {
                    const { contenidoNuevo, nuevo } = aplicarPedido(contenido, pedido, deporte);
                    return { contenidoNuevo, meta: { contenidoNuevo, nuevo } };
                },
                m => prefijoCommit(deporte) + mensajeDelTorneo(m.contenidoNuevo, pedido.torneo, m.nuevo)
            );
            return res.status(200).json({ success: true, lineas: listar(meta.contenidoNuevo) });
        }

        if (req.method === 'DELETE') {
            const torneo = validarNombre((req.body || {}).torneo, 'El nombre del torneo');
            const cantidad = (req.body || {}).cantidad;
            const { meta } = await editarArchivoConReintentos(
                config,
                contenido => {
                    const indices = new Set(parsearArchivo(contenido)
                        .filter(f => f.torneo === torneo).map(f => f.indice));
                    if (indices.size === 0) throw errorHttp(404, `No hay un torneo "${torneo}"`);
                    if (indices.size !== cantidad) {
                        throw errorHttp(409, 'El torneo cambió desde que abriste la lista. Actualizala y probá de nuevo.');
                    }
                    const contenidoNuevo = normalizarFinal(
                        contenido.split('\n').filter((_, i) => !indices.has(i)).join('\n'));
                    return { contenidoNuevo, meta: { contenidoNuevo } };
                },
                () => `${prefijoCommit(deporte)}Borrar torneo: ${torneo}`
            );
            return res.status(200).json({ success: true, lineas: listar(meta.contenidoNuevo) });
        }

        res.setHeader('Allow', 'GET, PUT, DELETE');
        return res.status(405).json({ error: 'Método no permitido' });
    } catch (error) {
        const status = error.statusCode || 500;
        if (status >= 500) console.error('Error en api/bowling:', error);
        return res.status(status).json({ error: error.message || 'Error al procesar el pedido' });
    }
}
