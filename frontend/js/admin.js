// Usuarios cargados desde la API.
const byId = id => document.getElementById(id);
const roles = { encargado: 'Encargado', tecnico: 'Técnico', administrador: 'Administrador' };
let usuarios = [];
let sucursales = [];
let sesion;
let editandoId = null;
let ocupado = false;

function mensaje(texto, error = false) {
    byId('mensaje').textContent = texto;
    byId('mensaje').style.color = error ? '#b64050' : '#257c53';
    byId('mensaje').setAttribute('role', error ? 'alert' : 'status');
}
async function api(ruta, method = 'GET', datos) {
    let response;
    try {
        response = await fetch('/api' + ruta, {
            method, credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(15000),
            headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': sesion?.csrfToken || '' },
            body: datos === undefined ? undefined : JSON.stringify(datos)
        });
    } catch { throw new Error('No se pudo conectar con el servidor. Revisa tu conexión.'); }
    const result = response.status === 204 ? null : await response.json();
    if (response.status === 401) location.replace('/index.html');
    if (!response.ok) throw new Error(result.error || 'No se pudo completar la operación.');
    return result;
}
function sucursalNombre(id) { return sucursales.find(s => s.id === id)?.nombre || '—'; }
function mostrarUsuarios() {
    const texto = byId('buscarUsuario').value.trim().toLowerCase();
    const rol = byId('filtroRol').value;
    const orden = byId('ordenUsuarios').value;
    const lista = usuarios.filter(u => (u.nombre + ' ' + u.correo).toLowerCase().includes(texto) && (rol === 'todos' || rol === u.rol));
    lista.sort((a, b) => {
        const campo = orden === 'rol' ? 'rol' : 'nombre';
        const primero = orden === 'sucursal' ? sucursalNombre(a.sucursalId) : a[campo];
        const segundo = orden === 'sucursal' ? sucursalNombre(b.sucursalId) : b[campo];
        return primero.localeCompare(segundo, 'es') * (orden === 'nombre-desc' ? -1 : 1);
    });
    const tabla = byId('tablaUsuarios');
    tabla.replaceChildren();
    for (const usuario of lista) {
        const fila = tabla.insertRow();
        for (const texto of [usuario.nombre, usuario.correo, roles[usuario.rol], sucursalNombre(usuario.sucursalId), usuario.activo ? 'Activo' : 'Desactivado']) {
            fila.insertCell().textContent = texto;
        }
        const acciones = fila.insertCell(); acciones.className = 'admin-row-actions';
        for (const [texto, clase, accion] of [['Editar', 'admin-edit', () => editar(usuario)], ['Eliminar', 'admin-delete', () => eliminar(usuario)]]) {
            const boton = document.createElement('button');
            boton.type = 'button'; boton.textContent = texto; boton.className = clase;
            boton.disabled = ocupado || usuario.id === sesion?.usuario.id;
            if (usuario.id === sesion?.usuario.id) boton.title = 'Tu cuenta debe gestionarla otro administrador.';
            boton.addEventListener('click', accion); acciones.append(boton);
        }
    }
    if (!lista.length) { const celda = tabla.insertRow().insertCell(); celda.colSpan = 6; celda.textContent = 'No se encontraron usuarios.'; }
    byId('mensajeTabla').textContent = `${lista.length} de ${usuarios.length} usuarios visibles.`;
    byId('totalUsuarios').textContent = usuarios.length;
    for (const [rol, nombre] of Object.entries(roles)) byId('total' + nombre).textContent = usuarios.filter(u => u.rol === rol).length;
}
function cambiarRol() {
    const encargado = byId('rolUsuario').value === 'encargado';
    byId('sucursalUsuario').disabled = !encargado;
    byId('sucursalUsuario').required = encargado;
    if (!encargado) byId('sucursalUsuario').value = '';
}
function limpiar() {
    editandoId = null;
    byId('formularioUsuario').reset();
    byId('contrasenaUsuario').required = true;
    byId('tituloFormulario').textContent = 'Agregar usuario';
    byId('guardarUsuario').textContent = 'Guardar usuario';
    cambiarRol();
}
function editar(usuario) {
    if (ocupado) return;
    editandoId = usuario.id;
    for (const campo of ['nombre', 'correo', 'rol']) byId(campo + 'Usuario').value = usuario[campo];
    byId('sucursalUsuario').value = usuario.sucursalId;
    byId('activoUsuario').value = String(usuario.activo);
    byId('contrasenaUsuario').value = '';
    byId('contrasenaUsuario').required = false;
    byId('tituloFormulario').textContent = 'Editar usuario';
    byId('guardarUsuario').textContent = 'Guardar cambios';
    cambiarRol();
    byId('formularioNuevoUsuario').scrollIntoView({ behavior: 'smooth' });
    byId('nombreUsuario').focus();
}
function bloquear(valor) {
    ocupado = valor;
    for (const elemento of byId('formularioUsuario').elements) elemento.disabled = valor;
    byId('recargar').disabled = valor;
    if (!valor) cambiarRol();
    mostrarUsuarios();
}
async function cargar() {
    usuarios = (await api('/admin/usuarios')).items;
    mostrarUsuarios();
}
async function guardar(event) {
    event.preventDefault();
    if (ocupado || !byId('formularioUsuario').reportValidity()) return;
    if (editandoId && !confirm('¿Guardar los cambios? Las sesiones de esta cuenta se cerrarán.')) return;
    const datos = { nombre: byId('nombreUsuario').value, correo: byId('correoUsuario').value,
        rol: byId('rolUsuario').value, sucursalId: byId('sucursalUsuario').value,
        activo: byId('activoUsuario').value === 'true', contrasena: byId('contrasenaUsuario').value };
    bloquear(true);
    try {
        const result = await api('/admin/usuarios' + (editandoId ? '/' + editandoId : ''), editandoId ? 'PUT' : 'POST', datos);
        usuarios = usuarios.filter(u => u.id !== result.item.id);
        usuarios.push(result.item); limpiar(); mensaje('Usuario guardado correctamente.');
    } catch (error) { mensaje(error.message, true); }
    finally { bloquear(false); }
}
async function eliminar(usuario) {
    if (ocupado || !confirm(`¿Eliminar definitivamente a ${usuario.nombre}? Perderá el acceso al sistema.`)) return;
    bloquear(true);
    try {
        await api('/admin/usuarios/' + usuario.id, 'DELETE', {});
        usuarios = usuarios.filter(u => u.id !== usuario.id);
        if (editandoId === usuario.id) limpiar();
        mensaje('Usuario eliminado.');
    } catch (error) { mensaje(error.message, true); }
    finally { bloquear(false); }
}
async function iniciar() {
    sesion = await api('/auth/me');
    if (sesion.usuario.rol !== 'administrador') {
        location.replace(sesion.usuario.rol === 'tecnico' ? '/pages/tecnico.html' : '/pages/encargado.html'); return;
    }
    byId('sesionNombre').textContent = sesion.usuario.nombre;
    byId('cerrarSesion').addEventListener('click', async () => {
        try { await api('/auth/logout', 'POST', {}); location.replace('/index.html'); }
        catch (error) { mensaje(error.message, true); }
    });
    sucursales = (await api('/admin/sucursales')).items;
    for (const sucursal of sucursales) byId('sucursalUsuario').add(new Option(sucursal.nombre, sucursal.id));
    await cargar(); limpiar(); mensaje('');
    byId('formularioUsuario').addEventListener('submit', guardar);
    byId('rolUsuario').addEventListener('change', cambiarRol);
    byId('cancelarEdicion').addEventListener('click', limpiar);
    byId('nuevoUsuario').addEventListener('click', () => { if (!ocupado) limpiar(); });
    for (const id of ['buscarUsuario', 'filtroRol', 'ordenUsuarios']) byId(id).addEventListener('input', mostrarUsuarios);
}
// Recargar si falla la conexión.
byId('recargar').addEventListener('click', () => location.reload());
byId('formularioUsuario').addEventListener('submit', event => event.preventDefault());
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
iniciar().catch(error => mensaje(error.message, true));
