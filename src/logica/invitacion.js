const WEB_PROTOTIPO = 'https://valeriagt.github.io/dividela-prototipo';

export const normalizarCodigo = (codigo) => String(codigo ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

export const enlaceInvitacion = (codigo) =>
  WEB_PROTOTIPO + '/unirse/?codigo=' + encodeURIComponent(normalizarCodigo(codigo));

export const rutaInvitacion = (codigo) => ({
  pathname: '/unirse',
  params: { codigo: normalizarCodigo(codigo) },
});
