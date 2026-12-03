// Utilidades mínimas para mostrar docs/openapi.yaml en /api-docs sin herramientas externas.
export const METODOS = ['get', 'post', 'put', 'patch', 'delete'];

// Sigue un `$ref` local (#/components/...). Otros nodos se devuelven tal cual.
export const resolver = (spec, nodo) => {
  if (!nodo?.$ref) return nodo;
  const destino = nodo.$ref.replace('#/', '').split('/').reduce((actual, clave) => actual?.[clave], spec);
  return resolver(spec, destino);
};

export const nombreDeTipo = (esquema) => {
  if (!esquema) return '';
  if (esquema.$ref) return esquema.$ref.split('/').pop();
  if (esquema.type === 'array') return `lista de ${nombreDeTipo(esquema.items)}`;
  if (esquema.allOf) return esquema.allOf.map(nombreDeTipo).filter(Boolean).join(' + ');
  return esquema.format ? `${esquema.type} (${esquema.format})` : esquema.type ?? 'object';
};

// Campos de un esquema, uniendo los de `allOf`.
export const camposDe = (spec, esquema) => {
  const real = resolver(spec, esquema);
  if (!real) return [];
  if (real.allOf) return real.allOf.flatMap((parte) => camposDe(spec, parte));
  return Object.entries(real.properties ?? {}).map(([nombre, definicion]) => ({
    nombre,
    tipo: nombreDeTipo(definicion),
    requerido: Boolean(real.required?.includes(nombre)),
    detalle: [definicion.enum?.join(' | '), definicion.description].filter(Boolean).join('. ')
  }));
};

// [{ titulo, valor }] a partir de `example` o `examples` de un contenido.
export const ejemplosDe = (contenido) => {
  if (contenido?.examples) {
    return Object.entries(contenido.examples).map(([clave, e]) => ({ titulo: e.summary ?? clave, valor: e.value }));
  }
  return contenido?.example === undefined ? [] : [{ titulo: 'Ejemplo', valor: contenido.example }];
};

export const formatearEjemplo = (valor) => (typeof valor === 'string' ? valor : JSON.stringify(valor, null, 2));

export const seguridadDe = (spec, operacion) => {
  const requisitos = operacion.security ?? spec.security ?? [];
  if (requisitos.length === 0) return 'Sin autenticación';
  return requisitos.map((r) => Object.keys(r).join(' + ')).join(' o ');
};

export const listarOperaciones = (spec) =>
  Object.entries(spec.paths ?? {}).flatMap(([ruta, item]) =>
    METODOS.filter((metodo) => item[metodo]).map((metodo) => ({
      id: `${metodo} ${ruta}`,
      ruta,
      metodo,
      servidor: item.servers?.[0]?.url ?? spec.servers?.[0]?.url ?? '',
      ...item[metodo]
    }))
  );
