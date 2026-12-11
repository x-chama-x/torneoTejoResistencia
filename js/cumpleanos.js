// =====================================================
// CUMPLEAÑOS (sección del inicio)
// =====================================================
// Los cumpleaños del grupo. Este archivo arma dos lugares:
//   - el inicio (index.html), abajo del Historial de ganadores de la
//     Nations League: una sola tarjeta, y abajo el botón "Calendario
//     extendido", que lleva a la página de los cumpleaños;
//   - esa página (cumpleanos.html): la misma tarjeta y la tabla con todos,
//     ordenada por el que viene (el de hoy en dorado, el próximo en azul).
// La tarjeta: el día del cumple, la del cumpleañero, con papelitos y el
// saludo; los demás días, la del próximo en cumplir y cuánto falta.
//
// Para sumar a alguien: agregarlo a CUMPLEANOS con el nombre como figura
// en enfrentamientos_directos.txt (así lleva su escudo), el nombre
// completo, el día y el mes. El orden de la lista no importa.
//
// "Hoy" es la fecha de Argentina, mire quien mire la página (un cumple
// arranca a las 00:00 de acá, no a las 00:00 de donde esté el que entra).
// Es la misma lista en el tejo y en el metegol: el grupo es el mismo.
// =====================================================

(function () {
    const CUMPLEANOS = [
        { jugador: 'Pedro',  nombre: 'Pedro Mazzoni',        dia: 1,  mes: 1 },
        { jugador: 'Chama',  nombre: 'Francisco Chiminelli', dia: 5,  mes: 1 },
        { jugador: 'Rafa',   nombre: 'Rafa Dieguez',         dia: 8,  mes: 1 },
        { jugador: 'Marco',  nombre: 'Marco Villamea',       dia: 22, mes: 1 },
        { jugador: 'Kovic',  nombre: 'Santiago Kovacs',      dia: 6,  mes: 2 },
        { jugador: 'Tomy',   nombre: 'Tomás de la Vega',     dia: 6,  mes: 3 },
        { jugador: 'Lucas',  nombre: 'Lucas Castagna',       dia: 11, mes: 4 },
        { jugador: 'Facu',   nombre: 'Facundo Morzella',     dia: 21, mes: 7 },
        { jugador: 'Hector', nombre: 'Hector Colombo',       dia: 24, mes: 8 },
        { jugador: 'Mateo',  nombre: 'Mateo Maydanski',      dia: 2,  mes: 10 },
        { jugador: 'Santi',  nombre: 'Santiago Beraja',      dia: 1,  mes: 11 }
    ];

    const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
        'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul',
        'ago', 'sep', 'oct', 'nov', 'dic'];

    // { anio, mes, dia } de hoy en Argentina
    function hoyEnArgentina() {
        const partes = {};
        new Intl.DateTimeFormat('en-US', {
            timeZone: 'America/Argentina/Buenos_Aires',
            year: 'numeric', month: 'numeric', day: 'numeric'
        }).formatToParts(new Date()).forEach(p => { partes[p.type] = parseInt(p.value, 10); });
        return { anio: partes.year, mes: partes.month, dia: partes.day };
    }

    // Días que faltan para el próximo cumple (0 = hoy). Con fechas UTC, así
    // ningún cambio de horario hace que un día mida 23 o 25 horas.
    function diasParaElCumple(c, hoy) {
        const base = Date.UTC(hoy.anio, hoy.mes - 1, hoy.dia);
        let fecha = Date.UTC(hoy.anio, c.mes - 1, c.dia);
        if (fecha < base) fecha = Date.UTC(hoy.anio + 1, c.mes - 1, c.dia);
        return Math.round((fecha - base) / 86400000);
    }

    const fechaLarga = c => `${c.dia} de ${MESES[c.mes - 1]}`;
    const fechaCorta = c => `${c.dia} ${MESES_CORTOS[c.mes - 1]}`;
    const lista = nombres => nombres.length > 1
        ? `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`
        : nombres[0];

    function textoFaltan(dias) {
        if (dias === 0) return '¡Hoy! 🎉';
        if (dias === 1) return 'Mañana';
        return `${dias} días`;
    }

    // Papelitos que caen detrás de la tarjeta del cumple. Las posiciones y
    // los tiempos salen del índice (no al azar), así se ve siempre igual.
    function confeti() {
        let html = '';
        for (let i = 0; i < 16; i++) {
            const izquierda = (i * 37 + 7) % 100;
            const demora = ((i * 0.53) % 3).toFixed(2);
            const duracion = (3 + (i % 4) * 0.6).toFixed(1);
            html += `<span style="left: ${izquierda}%; animation-delay: -${demora}s; animation-duration: ${duracion}s;"></span>`;
        }
        return `<div class="cumple-confeti" aria-hidden="true">${html}</div>`;
    }

    // La tarjeta de los que cumplen hoy (dorada, con papelitos) o la del
    // próximo cumple (azul, tranquila). Puede ser más de uno el mismo día.
    function tarjeta(quienes, esHoy) {
        const nombres = quienes.map(c => c.jugador);
        const escudos = quienes.map(c => escudoImg(c.jugador, 'cumple-tarjeta-escudo')).join('');
        const detalle = quienes.map(c => c.nombre).join(' · ') + ` · ${fechaLarga(quienes[0])}`;
        const varios = quienes.length > 1;
        const dias = quienes[0].dias;

        const titulo = esHoy
            ? `¡Hoy ${varios ? 'cumplen' : 'cumple'} ${lista(nombres)}! 🎂`
            : `${varios ? 'Próximos cumples' : 'Próximo cumple'}: ${lista(nombres)} 🎈`;
        const pie = esHoy
            ? '¡Feliz cumple de parte de toda la Resistencia! 🥳'
            : (dias === 1 ? '¡Es mañana!' : `Faltan ${dias} días`);

        return `
            <div class="cumple-tarjeta ${esHoy ? 'cumple-tarjeta-hoy' : 'cumple-tarjeta-proximo'}"${esHoy ? ' role="status"' : ''}>
                ${esHoy ? confeti() : ''}
                <div class="cumple-tarjeta-escudos">${escudos}</div>
                <div class="cumple-tarjeta-texto">
                    <div class="cumple-tarjeta-titulo">${titulo}</div>
                    <div class="cumple-tarjeta-nombre">${detalle}</div>
                    <div class="cumple-tarjeta-pie">${pie}</div>
                </div>
            </div>`;
    }

    function filaDeLaTabla(c, diasProximo) {
        const clase = c.dias === 0 ? 'cumple-es-hoy' : (c.dias === diasProximo ? 'cumple-proximo' : '');
        return `
            <tr${clase ? ` class="${clase}"` : ''}>
                <td>
                    <div class="cumple-jugador">
                        ${escudoImg(c.jugador)}
                        <div class="cumple-nombres">
                            <strong>${c.jugador}</strong>
                            <span class="cumple-nombre-completo">${c.nombre}</span>
                        </div>
                    </div>
                </td>
                <td><span class="fecha-larga">${fechaLarga(c)}</span><span class="fecha-corta">${fechaCorta(c)}</span></td>
                <td class="cumple-faltan">${textoFaltan(c.dias)}</td>
            </tr>`;
    }

    // Cada página arma lo que tenga: la tarjeta (inicio y página de los
    // cumpleaños), la tabla (solo la página) y los links entre las dos.
    function renderCumpleanos() {
        if (typeof escudoImg !== 'function') return;

        const hoy = hoyEnArgentina();
        const ordenados = CUMPLEANOS
            .map(c => ({ ...c, dias: diasParaElCumple(c, hoy) }))
            .sort((a, b) => a.dias - b.dias || a.jugador.localeCompare(b.jugador, 'es'));

        const deHoy = ordenados.filter(c => c.dias === 0);
        const primeroQueViene = ordenados.find(c => c.dias > 0);
        const diasProximo = primeroQueViene ? primeroQueViene.dias : -1;
        const proximos = ordenados.filter(c => c.dias === diasProximo);

        const contTarjeta = document.getElementById('cumple-tarjeta');
        if (contTarjeta) {
            contTarjeta.innerHTML = deHoy.length
                ? tarjeta(deHoy, true)
                : (proximos.length ? tarjeta(proximos, false) : '');
        }

        const tbody = document.querySelector('#cumpleanos-table tbody');
        if (tbody) tbody.innerHTML = ordenados.map(c => filaDeLaTabla(c, diasProximo)).join('');

        // "Calendario extendido" (en el inicio) y "Volver al inicio" (en la
        // página): que arrastren el ?deporte=, así desde el metegol no se
        // vuelve al tejo sin querer
        if (typeof urlDeporte === 'function') {
            document.querySelectorAll('a.link-cumple').forEach(a => {
                a.href = urlDeporte(a.getAttribute('href'));
            });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', renderCumpleanos);
    } else {
        renderCumpleanos();
    }
})();
