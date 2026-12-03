// MarketOps E3 - vistas del Técnico. Los datos vienen de Express y MongoDB.
(() => {
    'use strict';

    let csrfToken = '';
    const $ = (selector) => document.querySelector(selector);
    const api = async (route, options = {}) => {
        const response = await fetch(route, {
            credentials: 'same-origin', cache: 'no-store',
            ...options,
            headers: {
                ...(options.body ? { 'Content-Type': 'application/json' } : {}),
                ...(options.method && options.method !== 'GET' ? { 'X-CSRF-Token': csrfToken } : {}),
                ...(options.headers || {})
            }
        });
        const result = response.status === 204 ? {} : await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || `Error HTTP ${response.status}`);
        return result;
    };

    function cell(row, value, className = '') {
        const td = row.insertCell();
        if (className) td.className = className;
        td.textContent = value;
        return td;
    }
    function statusLabel(count) {
        if (count >= 2) return ['Atención requerida', 'tech-status-danger'];
        if (count === 1) return ['Revisar equipos', 'tech-status-warning'];
        return ['Operativa', 'tech-status-success'];
    }
    const formatDate = (value) => value
        ? new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))
        : 'Pendiente';

    async function checkSession() {
        try {
            const { usuario, csrfToken: token } = await api('/api/auth/me');
            if (usuario.rol !== 'tecnico') throw new Error('El usuario no tiene permisos de Técnico.');
            csrfToken = token;
            return true;
        } catch (error) {
            alert(error.message + ' Ingresa con una cuenta de Técnico.');
            window.location.replace('../index.html');
            return false;
        }
    }

    function enableLogout() {
        for (const link of document.querySelectorAll('.tech-signout')) {
            link.addEventListener('click', async (event) => {
                event.preventDefault();
                try { await api('/api/auth/logout', { method: 'POST', body: '{}' }); }
                catch (error) { console.warn('No se pudo cerrar sesión:', error.message); }
                window.location.href = '../index.html';
            });
        }
    }

    async function panel() {
        const filter = $('#filtroSucursal');
        const tbody = $('#sucursales');
        const controls = $('.tech-controls');
        const { items } = await api('/api/tecnico/sucursales');
        let descending = true;
        const sortButton = document.createElement('button');
        sortButton.type = 'button';
        sortButton.className = 'tech-action-link';
        sortButton.textContent = 'Ordenar: más fallas primero';
        controls.append(sortButton);

        function render() {
            const filtered = items.filter((item) => filter.value === 'todos' ||
                (filter.value === 'grave' ? item.problemas >= 2 : item.problemas <= 1));
            filtered.sort((a, b) => descending
                ? b.problemas - a.problemas : a.problemas - b.problemas);
            tbody.replaceChildren();
            filtered.forEach((item) => {
                const row = tbody.insertRow();
                cell(row, item.nombre, 'tech-cell-name');
                cell(row, String(item.problemas));
                const badgeCell = row.insertCell();
                const badge = document.createElement('span');
                const [label, cssClass] = statusLabel(item.problemas);
                badge.className = `tech-status ${cssClass}`;
                badge.textContent = label;
                badgeCell.append(badge);
                const linkCell = row.insertCell();
                const link = document.createElement('a');
                link.className = 'tech-row-link';
                link.textContent = 'Ver equipos';
                link.href = `detalle-sucursal.html?sucursal=${encodeURIComponent(item.id)}`;
                linkCell.append(link);
            });
            if (!filtered.length) {
                const row = tbody.insertRow();
                const message = cell(row, 'No hay sucursales con este filtro.');
                message.colSpan = 4;
            }
        }
        const totals = document.querySelectorAll('.tech-metric strong');
        totals[0].textContent = items.length;
        totals[1].textContent = items.reduce((sum, item) => sum + item.problemas, 0);
        totals[2].textContent = items.filter((item) => item.problemas === 0).length;
        const source = $('.tech-metric small');
        if (source) source.textContent = 'Información desde MongoDB';
        const note = $('.tech-footnote');
        if (note) note.textContent = 'Los indicadores se consultan al servidor y reflejan el estado de MongoDB.';
        filter.addEventListener('change', render);
        sortButton.addEventListener('click', () => {
            descending = !descending;
            sortButton.textContent = descending ? 'Ordenar: más fallas primero' : 'Ordenar: menos fallas primero';
            render();
        });
        render();
    }

    async function detalle() {
        const branchSelect = $('#sucursal');
        const tbody = $('#tablaEquipos');
        const message = $('#mensaje');
        const button = $('#guardarEstados');
        const { items: branches } = await api('/api/tecnico/sucursales');
        branchSelect.replaceChildren();
        for (const branch of branches) {
            const option = new Option(branch.nombre, branch.id);
            branchSelect.append(option);
        }
        const preferred = new URLSearchParams(location.search).get('sucursal');
        if (branches.some((branch) => branch.id === preferred)) branchSelect.value = preferred;
        let original = new Map();

        async function load() {
            if (!branchSelect.value) return;
            message.textContent = '';
            const result = await api(`/api/tecnico/sucursales/${branchSelect.value}/equipos`);
            const heading = $('#nombreSucursal');
            if (heading) heading.textContent = result.sucursal.nombre;
            original = new Map(result.items.map((item) => [item.id, item.estado]));
            tbody.replaceChildren();
            result.items.forEach((item) => {
                const row = tbody.insertRow();
                cell(row, item.nombre, 'tech-cell-name');
                cell(row, item.tipo);
                const td = row.insertCell();
                const select = document.createElement('select');
                select.className = 'tech-table-select';
                select.dataset.equipoId = item.id;
                select.setAttribute('aria-label', `Estado de ${item.nombre}`);
                ['funcionando', 'con falla', 'fuera de servicio'].forEach((state) => {
                    const option = new Option(state.charAt(0).toUpperCase() + state.slice(1), state);
                    select.append(option);
                });
                select.value = item.estado;
                td.append(select);
            });
        }
        branchSelect.addEventListener('change', () => load().catch((error) => message.textContent = error.message));
        button.addEventListener('click', async () => {
            const changed = [...tbody.querySelectorAll('select[data-equipo-id]')].filter((select) =>
                select.value !== original.get(select.dataset.equipoId));
            if (!changed.length) { message.textContent = 'No hay cambios pendientes.'; return; }
            if (!confirm(`¿Guardar el estado de ${changed.length} equipo(s)?`)) return;
            button.disabled = true;
            let saved = 0;
            try {
                for (const select of changed) {
                    await api(`/api/tecnico/equipos/${select.dataset.equipoId}/estado`, {
                        method: 'PATCH', body: JSON.stringify({ estado: select.value })
                    });
                    saved++;
                }
                await load();
                message.textContent = `Se actualizaron ${saved} equipo(s) en MongoDB.`;
            } catch (error) {
                message.textContent = `Guardados ${saved} de ${changed.length}. ${error.message}`;
            } finally {
                button.disabled = false;
            }
        });
        await load();
    }

    async function historial() {
        const tbody = $('#incidencias');
        const branchSelect = $('#historialSucursal');
        const date = $('#fechaHistorial');
        const { items: branches } = await api('/api/tecnico/sucursales');
        branchSelect.replaceChildren(new Option('Todas las sucursales', 'todas'));
        branches.forEach((branch) => branchSelect.append(new Option(branch.nombre, branch.id)));
        const note = $('.tech-footnote');
        async function load() {
            const args = new URLSearchParams();
            if (branchSelect.value !== 'todas') args.set('sucursalId', branchSelect.value);
            if (date.value) args.set('fecha', date.value);
            const { items } = await api(`/api/tecnico/incidencias?${args}`);
            tbody.replaceChildren();
            items.forEach((item) => {
                const row = tbody.insertRow();
                cell(row, item.sucursalNombre, 'tech-cell-name');
                cell(row, item.equipoNombre);
                cell(row, item.descripcion);
                cell(row, formatDate(item.fechaReporte));
                cell(row, formatDate(item.fechaResolucion));
                const action = row.insertCell();
                if (item.estado === 'pendiente') {
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.textContent = 'Resolver';
                    button.className = 'tech-action-link';
                    button.addEventListener('click', async () => {
                        if (!confirm(`¿Marcar como resuelta la incidencia de ${item.equipoNombre}?`)) return;
                        button.disabled = true;
                        try {
                            await api(`/api/tecnico/incidencias/${item.id}/resolver`, { method: 'PATCH', body: '{}' });
                            await load();
                        } catch (error) {
                            alert(error.message);
                            button.disabled = false;
                        }
                    });
                    action.append(button);
                } else action.textContent = 'Resuelta';
            });
            if (!items.length) {
                const row = tbody.insertRow();
                const message = cell(row, 'No hay incidencias con estos filtros.');
                message.colSpan = 6;
            }
            if (note) note.textContent = `Mostrando ${items.length} incidencia(s) consultadas en MongoDB (máximo 300).`;
        }
        branchSelect.addEventListener('change', () => load().catch((error) => alert(error.message)));
        date.addEventListener('change', () => load().catch((error) => alert(error.message)));
        await load();
    }

    document.addEventListener('DOMContentLoaded', async () => {
        if (!await checkSession()) return;
        enableLogout();
        try {
            if ($('#sucursales')) await panel();
            else if ($('#tablaEquipos')) await detalle();
            else if ($('#incidencias')) await historial();
        } catch (error) {
            console.error(error);
            alert('No se pudieron cargar los datos: ' + error.message);
        }
    });
})();
