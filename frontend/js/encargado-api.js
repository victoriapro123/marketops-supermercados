(() => {
    'use strict';
    const byId = (id) => document.getElementById(id);
    const page = document.body.dataset.page;
    let csrfToken;
    let equipos = [];

    function message(text = '', error = false) {
        byId('mensaje').textContent = text;
        byId('mensaje').className = error ? 'mensaje error' : 'mensaje';
        byId('mensaje').setAttribute('role', error ? 'alert' : 'status');
    }
    async function request(path, options = {}) {
        let response;
        try {
            response = await fetch(`/api${path}`, {
                ...options, credentials: 'same-origin', cache: 'no-store',
                signal: AbortSignal.timeout(15000),
                headers: { 'Content-Type': 'application/json', ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}), ...options.headers }
            });
        } catch {
            throw new Error('No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.');
        }
        const data = response.status === 204 ? null : await response.json().catch(() => null);
        if (!response.ok) {
            if (response.status === 401 && page !== 'login') location.replace('/index.html');
            const error = new Error(data?.error || 'No se pudo completar la operación. Inténtalo de nuevo.');
            error.status = response.status;
            error.fields = data?.campos;
            throw error;
        }
        return data;
    }
    function badge(text) {
        const span = document.createElement('span');
        span.className = `estado ${text === 'funcionando' || text === 'resuelta' ? 'funcionando' : text === 'fuera de servicio' ? 'fuera' : 'falla'}`;
        span.textContent = text.charAt(0).toUpperCase() + text.slice(1);
        return span;
    }
    function cell(row, content) {
        const td = row.insertCell();
        if (content instanceof Node) td.append(content);
        else td.textContent = content;
        return td;
    }
    function tableMessage(id, text, columns) {
        const tbody = byId(id);
        tbody.replaceChildren();
        cell(tbody.insertRow(), text).colSpan = columns;
    }
    function showEquipment() {
        const search = byId('buscarEquipo').value.trim().toLocaleLowerCase('es');
        const state = byId('filtro').value;
        const sort = byId('ordenEquipos').value;
        const items = equipos.filter((e) => `${e.nombre} ${e.tipo}`.toLocaleLowerCase('es').includes(search) && (state === 'todos' || e.estado === state))
            .sort((a, b) => a[sort].localeCompare(b[sort], 'es', { numeric: true }));
        const tbody = byId('equipos');
        tbody.replaceChildren();
        for (const item of items) {
            const row = tbody.insertRow();
            cell(row, item.nombre); cell(row, item.tipo); cell(row, badge(item.estado));
            const link = document.createElement('a');
            link.href = `reporte-falla.html?equipo=${encodeURIComponent(item.id)}`;
            link.textContent = 'Reportar falla';
            link.setAttribute('aria-label', `Reportar falla de ${item.nombre}`);
            cell(row, link);
        }
        if (!items.length) tableMessage('equipos', 'No hay equipos que coincidan con la búsqueda.', 4);
        byId('cantidad').textContent = `${items.length} de ${equipos.length} equipos`;
        for (const [id, value] of [['totalEquipos', equipos.length], ['totalFuncionando', equipos.filter(e => e.estado === 'funcionando').length], ['totalFalla', equipos.filter(e => e.estado === 'con falla').length], ['totalFuera', equipos.filter(e => e.estado === 'fuera de servicio').length]]) byId(id).textContent = value;
    }
    async function loadEquipment() {
        byId('actualizar').disabled = true;
        message();
        try {
            equipos = (await request('/equipos')).items;
            showEquipment();
        } catch (error) {
            equipos = [];
            tableMessage('equipos', 'No se pudieron cargar los equipos.', 4);
            byId('cantidad').textContent = '';
            for (const id of ['totalEquipos', 'totalFuncionando', 'totalFalla', 'totalFuera']) byId(id).textContent = '—';
            message(error.message, true);
        } finally { byId('actualizar').disabled = false; }
    }
    async function setupReport() {
        const form = byId('formularioFalla');
        const submit = byId('enviarReporte');
        let key = crypto.randomUUID();
        let snapshot;
        const load = async () => {
            submit.disabled = true;
            byId('equipo').disabled = true;
            message();
            try {
                equipos = (await request('/equipos')).items;
                const select = byId('equipo');
                select.replaceChildren(new Option('Selecciona un equipo', ''));
                for (const equipo of equipos) select.add(new Option(`${equipo.nombre} · ${equipo.tipo}`, equipo.id));
                const selected = new URLSearchParams(location.search).get('equipo');
                if (equipos.some(e => e.id === selected)) select.value = selected;
                select.disabled = !equipos.length;
                submit.disabled = !equipos.length;
                byId('reintentar').hidden = true;
                if (!equipos.length) message('Tu sucursal todavía no tiene equipos registrados.');
            } catch (error) {
                byId('equipo').replaceChildren(new Option('No se pudieron cargar los equipos', ''));
                byId('reintentar').hidden = false;
                message(error.message, true);
            }
        };
        byId('reintentar').addEventListener('click', load);
        form.addEventListener('input', () => {
            byId('verHistorial').hidden = true;
            byId('descripcion').setCustomValidity('');
        });
        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            const description = byId('descripcion');
            if (description.value.trim().length < 10) {
                description.setCustomValidity('Describe la falla con al menos 10 caracteres.');
                description.reportValidity(); return;
            }
            if (submit.disabled || !form.reportValidity() || !confirm('¿Deseas registrar esta falla?')) return;
            const body = JSON.stringify({ equipoId: byId('equipo').value, descripcion: description.value.trim(), estadoReportado: byId('estadoReportado').value });
            if (snapshot && snapshot !== body) key = crypto.randomUUID();
            snapshot = body;
            submit.disabled = true; submit.textContent = 'Enviando…'; message();
            try {
                await request('/incidencias', { method: 'POST', body, headers: { 'Idempotency-Key': key } });
                form.reset(); key = crypto.randomUUID(); snapshot = undefined;
                message('La falla fue registrada.');
                byId('verHistorial').hidden = false;
            } catch (error) {
                message(error.fields ? `${error.message} ${Object.values(error.fields).join(' ')}` : error.message, true);
            } finally { submit.disabled = false; submit.textContent = 'Enviar reporte'; }
        });
        await load();
    }
    async function setupHistory() {
        let pagina = 1;
        let sequence = 0;
        const format = (date) => new Intl.DateTimeFormat('es-CL', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Santiago' }).format(new Date(date));
        const load = async () => {
            const current = ++sequence;
            message();
            byId('anterior').disabled = true;
            byId('siguiente').disabled = true;
            if (byId('desde').value && byId('hasta').value && byId('desde').value > byId('hasta').value) {
                message('La fecha inicial no puede ser posterior a la final.', true); return;
            }
            const query = new URLSearchParams({ pagina, estado: byId('estadoIncidencia').value });
            if (byId('desde').value) query.set('desde', byId('desde').value);
            if (byId('hasta').value) query.set('hasta', byId('hasta').value);
            try {
                const data = await request(`/incidencias?${query}`);
                if (current !== sequence) return;
                const tbody = byId('incidencias'); tbody.replaceChildren();
                for (const item of data.items) {
                    const row = tbody.insertRow();
                    cell(row, item.equipoNombre); cell(row, item.descripcion).className = 'descripcion';
                    cell(row, format(item.fechaReporte)); cell(row, item.fechaResolucion ? format(item.fechaResolucion) : 'Pendiente');
                    cell(row, badge(item.estado));
                }
                if (!data.items.length) tableMessage('incidencias', 'No hay incidencias para estos filtros.', 5);
                byId('cantidad').textContent = `${data.total} incidencias · Página ${pagina} de ${Math.max(1, Math.ceil(data.total / data.limite))}`;
                byId('anterior').disabled = pagina <= 1;
                byId('siguiente').disabled = pagina * data.limite >= data.total;
            } catch (error) {
                if (current !== sequence) return;
                tableMessage('incidencias', 'No se pudo cargar el historial.', 5);
                byId('cantidad').textContent = ''; message(error.message, true);
            }
        };
        byId('filtrosHistorial').addEventListener('submit', (e) => { e.preventDefault(); pagina = 1; load(); });
        byId('filtrosHistorial').addEventListener('reset', () => { pagina = 1; setTimeout(load, 0); });
        byId('anterior').addEventListener('click', () => { pagina--; load(); });
        byId('siguiente').addEventListener('click', () => { pagina++; load(); });
        await load();
    }
    const rolePaths = { encargado: '/pages/encargado.html', tecnico: '/pages/tecnico.html', administrador: '/pages/admin.html' };
    async function init() {
        if (page === 'login') {
            byId('formularioLogin').addEventListener('submit', async (event) => {
                event.preventDefault();
                const button = byId('ingresar'); if (button.disabled) return;
                button.disabled = true; button.textContent = 'Ingresando…'; message();
                try {
                    const data = await request('/auth/login', { method: 'POST', body: JSON.stringify({ correo: byId('correo').value, contrasena: byId('contrasena').value }) });
                    location.replace(rolePaths[data.usuario.rol] || '/index.html');
                } catch (error) { message(error.message, true); }
                finally { button.disabled = false; button.textContent = 'Ingresar'; }
            });
            try {
                const data = await request('/auth/me');
                if (rolePaths[data.usuario.rol]) location.replace(rolePaths[data.usuario.rol]);
            } catch (error) { if (error.status !== 401) message(error.message, true); }
            return;
        }
        const data = await request('/auth/me');
        csrfToken = data.csrfToken;
        if (data.usuario.rol !== 'encargado' || !data.usuario.sucursal) {
            location.replace(rolePaths[data.usuario.rol] || '/index.html'); return;
        }
        byId('usuario').textContent = data.usuario.nombre;
        document.querySelectorAll('.sucursal').forEach(e => { e.textContent = data.usuario.sucursal.nombre; });
        document.querySelector('.cerrar-sesion').addEventListener('click', async (event) => {
            event.target.disabled = true;
            try { await request('/auth/logout', { method: 'POST', body: '{}' }); location.replace('/index.html'); }
            catch (error) { message(error.message, true); event.target.disabled = false; }
        });
        if (page === 'equipos') {
            for (const id of ['buscarEquipo', 'filtro', 'ordenEquipos']) byId(id).addEventListener('input', showEquipment);
            byId('actualizar').addEventListener('click', loadEquipment);
            await loadEquipment();
        } else if (page === 'reporte') await setupReport();
        else if (page === 'historial') await setupHistory();
    }
    window.addEventListener('pageshow', (event) => { if (event.persisted) location.reload(); });
    init().catch(error => message(error.message, true)).finally(() => byId('contenido')?.setAttribute('aria-busy', 'false'));
})();
