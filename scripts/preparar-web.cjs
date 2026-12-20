const { copyFileSync, mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const dist = join(__dirname, '..', 'dist');
const index = join(dist, 'index.html');
copyFileSync(index, join(dist, '404.html'));
writeFileSync(join(dist, '.gitignore'), '');

const html = readFileSync(index, 'utf8');
// Estas URL públicas necesitan un HTTP 200 incluso si se abren fuera del enrutador de la app.
const publicas = {
  ayuda: 'Ayuda de Dividela',
  privacidad: 'Política de privacidad de Dividela',
  unirse: 'Invitación de Dividela',
  'eliminacion-de-cuenta': 'Eliminación de cuenta de Dividela',
};

for (const [ruta, titulo] of Object.entries(publicas)) {
  const directorio = join(dist, ruta);
  mkdirSync(directorio, { recursive: true });
  writeFileSync(join(directorio, 'index.html'), html.replace(/<title>[^<]*<\/title>/, '<title>' + titulo + '</title>'));
}
