// Menú lateral, igual en todas las páginas. Los links arrastran el
// ?deporte= de la página actual (urlDeporte, de js/deportes.js), así que
// navegando dentro del metegol no se vuelve al tejo sin querer. Abajo de
// todo hay un link por cada uno de los otros deportes, a la misma página.
document.addEventListener('DOMContentLoaded', () => {
    // [archivo, texto, title, deportes donde aparece (null = todos)]
    // Las que son de partidos de a dos no van en el bowling
    const duelos = Object.values(DEPORTES).filter(d => d.tipo === 'duelo').map(d => d.id);
    const paginas = [
        ['index.html', 'Inicio', 'Inicio', null],
        ['simulador.html', 'Simulador', 'Simulador', null],
        ['partido.html', 'Partido 1vs1', 'Simulador de Partido 1vs1', duelos],
        ['torneos.html', 'Torneos', 'Torneos', null],
        ['estadisticas.html', 'Estadísticas', 'Estadísticas', ['bowling']],
        ['copadecampeones.html', 'Copa de Campeones', 'Copa de Campeones', duelos],
        ['nationsleague.html', DEPORTE.nombreLiga, DEPORTE.nombreLiga, duelos],
        ['airhockeygame.html', 'Air Hockey', 'Air Hockey', ['tejo']],
        ['sabermas.html', 'Saber Más', 'Saber Más', null]
    ];
    const links = paginas
        .filter(([, , , solo]) => !solo || solo.includes(DEPORTE.id))
        .map(([href, texto, title]) => `<a href="${urlDeporte(href)}" data-pagina="${href}" title="${title}">${texto}</a>`)
        .join('\n        ');

    // Si la página actual no existe en el otro deporte (ej. Air Hockey),
    // el cambio de deporte lleva al inicio. Las que no están en el menú
    // pero existen en todos los deportes (los cumpleaños, que se abren
    // desde el inicio) se quedan en la misma página.
    const sinMenu = ['cumpleanos.html'];
    const actual = window.location.pathname.split('/').pop() || 'index.html';

    // Una página de duelos abierta en el bowling (o al revés), por un link
    // escrito a mano: no hay nada que mostrar, se va al inicio de ese deporte
    if ((DEPORTE.tipo === 'lineas' || actual === 'estadisticas.html') &&
        paginas.some(([href, , , solo]) => href === actual && solo && !solo.includes(DEPORTE.id))) {
        window.location.replace(urlDeporte('index.html'));
        return;
    }

    const cambios = Object.values(DEPORTES)
        .filter(d => d.id !== DEPORTE.id)
        .map(d => {
            const existe = sinMenu.includes(actual) ||
                paginas.some(([href, , , solo]) => href === actual && (!solo || solo.includes(d.id)));
            const destino = urlDeporte(existe ? actual + window.location.hash : 'index.html', d.id);
            return `<a href="${destino}" class="cambiar-deporte" title="Ir a ${d.nombre}">⇄ Ir a ${d.nombre}</a>`;
        })
        .join('\n        ');

    const menuHTML = `
    <button id="menu-toggle" class="menu-toggle" title="Abrir Menú">☰</button>
    <nav id="sidebar" class="sidebar">
        <h2>${DEPORTE.nombre}</h2>
        ${links}
        ${cambios}
        <div id="contador-visitas" class="contador-visitas" hidden></div>
        <div class="sidebar-footer">
            <img src="img/favicon2.png" alt="Logo">
            <br>
            <a href="https://github.com/x-chama-x" target="_blank" rel="noopener noreferrer" class="github-link">𝑷𝒐𝒘𝒆𝒓𝒆𝒅 𝒃𝒚 𝒙_𝒄𝒉𝒂𝒎𝒂_𝒙</a>
        </div>
    </nav>
    `;

    document.body.insertAdjacentHTML('afterbegin', menuHTML);

    const menuToggle = document.getElementById('menu-toggle');
    const sidebar = document.getElementById('sidebar');

    if (menuToggle && sidebar) {
        menuToggle.addEventListener('click', () => {
            sidebar.classList.toggle('open');
        });

        // Add active class to current page link
        const currentPath = window.location.pathname.split('/').pop() || 'index.html';
        sidebar.querySelectorAll('a[data-pagina]').forEach(link => {
            if (link.dataset.pagina === currentPath) {
                link.classList.add('active');
            }
        });

        // Close sidebar when clicking outside on mobile
        document.addEventListener('click', (e) => {
            if (window.innerWidth <= 900) {
                if (!sidebar.contains(e.target) && e.target !== menuToggle) {
                    sidebar.classList.remove('open');
                }
            }
        });
    }

    mostrarContadorDeVisitas();
});

// Contador de visitas (api/visitas.js): personas distintas (por IP) que
// entraron en el mes; vuelve a cero el 1° de cada mes. Cada página avisa
// que entró alguien y la API cuenta cada IP una sola vez, así que recargar
// o cambiar de página no suma. Si la API no responde (el sitio abierto en
// la compu, o la base sin configurar en Vercel) el contador no aparece.
function mostrarContadorDeVisitas() {
    const el = document.getElementById('contador-visitas');
    if (!el || typeof fetch !== 'function') return;

    fetch('/api/visitas', { method: 'POST', cache: 'no-store' })
        .then(r => (r.ok ? r.json() : null))
        .then(datos => {
            if (!datos || typeof datos.visitas !== 'number') return;
            el.textContent = `Contador de visitas: ${datos.visitas.toLocaleString('es-AR')}`;
            el.title = 'Personas distintas (por IP) que entraron este mes. Vuelve a cero el 1° de cada mes.';
            el.hidden = false;
        })
        .catch(() => { /* sin contador */ });
}
