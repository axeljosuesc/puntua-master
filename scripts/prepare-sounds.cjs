// Copia las fuentes de audio a un directorio local ignorado por Git.
// La distribución requiere autorización de los titulares.
const fs = require('node:fs');
const path = require('node:path');

const folder = process.argv[2];
if (!folder) throw Error('Uso: node scripts/prepare-sounds.cjs <carpeta de MP3>');
const mapping = {
  tap: ['Boton1.mp3','boton.mp3'], selection: ['Boton2.mp3','boton_alternativo.mp3'],
  correct: ['Correcto.mp3','correcto.mp3'], incorrect: ['Incorrecto.mp3','incorrecto.mp3'],
  simulacro: ['Simulacro.mp3','simulacro.mp3'], completed: ['Lecciónterminada.mp3','leccion_terminada.mp3'],
  notification: ['Notificación_.mp3','notificacion.mp3'], reward: ['Recompensa_.mp3','recompensa.mp3'],
  mission: ['Misióncomoleta.mp3','mision_completada.mp3'], promotion: ['Subirrongo.mp3','subir_rango.mp3'],
  chest: ['Cofre.mp3','cofre.mp3'],
};
const output = path.resolve(__dirname, '../assets/sonidos');
for (const [original, normalized] of Object.values(mapping)) {
  const source = path.join(folder, original);
  if (!fs.existsSync(source) || fs.statSync(source).size === 0) throw Error('Falta ' + original);
  fs.copyFileSync(source, path.join(output, normalized));
}
const entries = Object.entries(mapping).map(([event,[, name]]) => '  '+event+': require("./'+name+'"),');
fs.writeFileSync(path.join(output,'sources.local.ts'), 'export const soundAssets = {\n'+entries.join('\n')+'\n};\n');
console.log('11 sonidos preparados para pruebas locales');
