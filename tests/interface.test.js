import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
const settle = () => new Promise(resolve => setTimeout(resolve, 30));
test('Formulario administrador: crear, editar, filtrar y eliminar (DOM y API simulados)', async () => {
    const dom = new JSDOM(await readFile('frontend/pages/admin.html', 'utf8'), { url: 'http://localhost/pages/admin.html', runScripts: 'outside-only' });
    const w = dom.window;
    w.confirm = () => true; w.HTMLElement.prototype.scrollIntoView = () => {};
    let users = [{ id: '1', nombre: 'Administrador', correo: 'admin@test.cl', rol: 'administrador', sucursalId: '', activo: true }];
    w.fetch = async (url, options) => {
        let data;
        if (url.endsWith('/auth/me')) data = { usuario: users[0], csrfToken: 'csrf' };
        else if (url.endsWith('/sucursales')) data = { items: [{ id: 'centro', nombre: 'Centro' }] };
        else if (options.method === 'GET') data = { items: users };
        else if (options.method === 'DELETE') { users = users.filter(u => u.id !== '2'); return { status: 204, ok: true }; }
        else {
            assert.equal(options.headers['X-CSRF-Token'], 'csrf');
            const item = { ...JSON.parse(options.body), id: '2' }; users = [users[0], item]; data = { item };
        }
        return { status: 200, ok: true, json: async () => data };
    };
    try {
        w.eval(await readFile('frontend/js/admin.js', 'utf8')); await settle();
        const el = id => w.document.getElementById(id);
        assert.equal(el('totalUsuarios').textContent, '1');
        for (const [id, value] of Object.entries({ nombreUsuario: 'Cuenta de prueba', correoUsuario: 'cuenta@test.cl', rolUsuario: 'encargado', sucursalUsuario: 'centro', contrasenaUsuario: 'Clave-prueba-2026' })) el(id).value = value;
        el('rolUsuario').dispatchEvent(new w.Event('change'));
        el('formularioUsuario').dispatchEvent(new w.Event('submit', { cancelable: true })); await settle();
        assert.equal(el('totalUsuarios').textContent, '2');
        el('buscarUsuario').value = 'cuenta'; el('buscarUsuario').dispatchEvent(new w.Event('input'));
        assert.equal(el('tablaUsuarios').rows.length, 1);
        el('tablaUsuarios').querySelector('.admin-edit').click();
        el('rolUsuario').value = 'tecnico'; el('rolUsuario').dispatchEvent(new w.Event('change'));
        assert.equal(el('sucursalUsuario').disabled, true);
        el('formularioUsuario').dispatchEvent(new w.Event('submit', { cancelable: true })); await settle();
        assert.ok(el('tablaUsuarios').textContent.includes('Técnico'));
        el('tablaUsuarios').querySelector('.admin-delete').click(); await settle();
        assert.equal(el('totalUsuarios').textContent, '1');
    } finally { w.close(); }
});
test('Vistas encargado: los elementos requeridos por su API están conectados', async () => {
    for (const name of ['encargado', 'reporte-falla', 'historial-local']) {
        const dom = new JSDOM(await readFile(`frontend/pages/${name}.html`, 'utf8'), { url: `http://localhost/pages/${name}.html`, runScripts: 'outside-only' });
        const w = dom.window;
        w.fetch = async url => ({ ok: true, status: 200, json: async () => url.endsWith('/auth/me') ? { usuario: { nombre: 'Encargado', rol: 'encargado', sucursal: { nombre: 'Centro' } }, csrfToken: 'test' } : { items: [], total: 0, limite: 20 } });
        try {
            w.eval(await readFile('frontend/js/encargado-api.js', 'utf8')); await settle();
            const msg = w.document.getElementById('mensaje').textContent;
            assert.ok(msg === '' || msg === 'Tu sucursal todavía no tiene equipos registrados.', name + ': ' + msg);
            assert.equal(w.document.getElementById('contenido').getAttribute('aria-busy'), 'false');
        } finally { w.close(); }
    }
});
