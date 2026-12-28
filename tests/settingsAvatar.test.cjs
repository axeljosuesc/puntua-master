const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const path = require('node:path');

function load(file, modules) {
  const source = fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  } });
  const api = {};
  new Function('require', 'exports', outputText)(name => modules[name], api);
  return api;
}

test('desactivar vibraciones silencia todos los efectos y persiste al reiniciar', async () => {
  let stored;
  let calls = 0;
  const play = () => { calls++; };
  const modules = {
    'react-native': { Platform: { OS: 'ios' } },
    '@react-native-async-storage/async-storage': { __esModule: true, default: {
      getItem: async () => stored, setItem: async (_, value) => { stored = value; },
    } },
    'expo-haptics': { impactAsync: play, selectionAsync: play, notificationAsync: play,
      ImpactFeedbackStyle: {}, NotificationFeedbackType: {} },
  };
  const api = load('utils/haptics.ts', modules);
  await api.setHapticsEnabled(false);
  const restarted = load('utils/haptics.ts', modules);
  for (const effect of ['selection', 'tap', 'correct', 'incorrect', 'reward', 'promotion']) {
    await restarted.haptic(effect);
  }
  assert.equal(calls, 0);
  await restarted.setHapticsEnabled(true);
  await restarted.haptic('correct');
  assert.equal(calls, 1);
});

test('galería cancelada y cámara denegada no escriben en Storage', async () => {
  let permissions = 0;
  const api = load('data/avatarService.ts', {
    'react-native': { Platform: { OS: 'android' } },
    'expo-image-picker': {
      requestCameraPermissionsAsync: async () => { permissions++; return { granted: false }; },
      launchImageLibraryAsync: async () => ({ canceled: true }),
    },
  });
  assert.equal(await api.pickAvatar(false), null);
  assert.equal(permissions, 0);
  await assert.rejects(api.pickAvatar(true), api.PhotoError);
  assert.equal(permissions, 1);
});

test('cámara y galería preparan una vista previa cuadrada sin subir la foto', async () => {
  const result = { canceled: false, assets: [{ type: 'image', width: 1200, height: 900, uri: 'input' }] };
  let deleted = 0;
  const api = load('data/avatarService.ts', {
    'react-native': { Platform: { OS: 'ios' } },
    'expo-image-picker': {
      requestCameraPermissionsAsync: async () => ({ granted: true }),
      launchCameraAsync: async () => result,
      launchImageLibraryAsync: async () => result,
    },
    'expo-file-system': { File: class {
      exists = true;
      async arrayBuffer() { return Uint8Array.from([255, 216, 255]).buffer; }
      delete() { deleted++; }
    } },
    'expo-image-manipulator': {
      SaveFormat: { JPEG: 'jpeg' },
      ImageManipulator: { manipulate: () => ({
        crop: rect => assert.deepEqual(rect, { originX: 150, originY: 0, width: 900, height: 900 }),
        resize: size => assert.deepEqual(size, { width: 512, height: 512 }),
        renderAsync: async () => ({
          saveAsync: async options => {
            assert.equal(options.format, 'jpeg');
            return { uri: 'output', base64: '/9j/' };
          },
          release() {},
        }),
        release() {},
      }) },
    },
  });
  for (const camera of [false, true]) {
    assert.equal((await api.pickAvatar(camera)).uri, 'data:image/jpeg;base64,/9j/');
  }
  assert.equal(deleted, 2);
});

test('la cuenta usa una ruta privada, propaga el fallo de subida y elimina solo su archivo', async () => {
  const file = 'user/avatar.jpg';
  let uploadError = new Error('offline');
  const storage = {
    list: async () => ({ data: [{ name: 'avatar.jpg' }] }),
    createSignedUrl: async p => { assert.equal(p, file); return { data: { signedUrl: 'signed' } }; },
    upload: async (p, _, options) => {
      assert.equal(p, file);
      assert.equal(options.upsert, true);
      return { error: uploadError };
    },
    remove: async paths => { assert.deepEqual(paths, [file]); return { data: [{}] }; },
  };
  const api = load('data/avatarService.ts', {
    '../../lib/supabase': { client: () => ({ storage: { from: () => storage } }) },
  });
  assert.equal(await api.loadAvatar('user'), 'signed');
  await assert.rejects(api.saveAvatar('user', { bytes: new ArrayBuffer(4) }), /offline/);
  uploadError = { status: 400, statusCode: '404', message: 'Bucket not found' };
  await assert.rejects(api.saveAvatar('user', { bytes: new ArrayBuffer(4) }),
    { message: 'El almacenamiento de fotos aún no está habilitado.' });
  uploadError = { status: 400, statusCode: '403', message: 'new row violates row-level security policy' };
  await assert.rejects(api.saveAvatar('user', { bytes: new ArrayBuffer(4) }),
    { message: 'Tu cuenta no tiene permiso para acceder a esta foto.' });
  await api.removeAvatar('user');
});
