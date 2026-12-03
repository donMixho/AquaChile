import { generarEnlaceGoogleCalendar, generarIcsEntrevista } from '../google_calendar';

const base = {
  candidatoNombre: 'Juan Pérez',
  candidatoEmail: 'juan@correo.cl',
  cargo: 'Operario de planta',
  fechaHora: '2026-12-10T13:00:00Z',
  modalidad: 'Videollamada',
  enlaceMeet: 'https://meet.google.com/abc-defg-hij',
  lugar: ''
};

const parametros = (url) => new URL(url).searchParams;

describe('generarEnlaceGoogleCalendar', () => {
  it('construye la URL oficial de plantilla con título, 45 minutos, invitado y enlace Meet.', () => {
    const url = generarEnlaceGoogleCalendar(base);
    const p = parametros(url);

    expect(url.startsWith('https://calendar.google.com/calendar/render?')).toBe(true);
    expect(p.get('action')).toBe('TEMPLATE');
    expect(p.get('text')).toBe('Entrevista AquaChile - Juan Pérez (Operario de planta)');
    expect(p.get('dates')).toBe('20261210T130000Z/20261210T134500Z');
    expect(p.get('location')).toBe('https://meet.google.com/abc-defg-hij');
    expect(p.get('add')).toBe('juan@correo.cl');
    expect(p.get('details')).toContain('Cargo: Operario de planta');
  });

  it('usa el lugar físico cuando la modalidad es presencial.', () => {
    const p = parametros(generarEnlaceGoogleCalendar({ ...base, modalidad: 'Presencial', lugar: 'Planta Calbuco' }));

    expect(p.get('location')).toBe('Planta Calbuco');
    expect(p.get('details')).toContain('Modalidad: Presencial');
  });

  it('omite el invitado si no hay correo y rechaza fechas inválidas.', () => {
    expect(parametros(generarEnlaceGoogleCalendar({ ...base, candidatoEmail: '' })).has('add')).toBe(false);
    expect(() => generarEnlaceGoogleCalendar({ ...base, fechaHora: 'no-es-fecha' })).toThrowError(/no es válida/);
    expect(() => generarEnlaceGoogleCalendar({ ...base, fechaHora: '' })).toThrowError(/no es válida/);
  });
});

describe('generarIcsEntrevista', () => {
  it('genera un VEVENT válido con horario, ubicación e invitado.', () => {
    const ics = generarIcsEntrevista(base, new Date('2026-12-01T00:00:00Z'));

    expect(ics.startsWith('BEGIN:VCALENDAR')).toBe(true);
    expect(ics).toContain('DTSTART:20261210T130000Z');
    expect(ics).toContain('DTEND:20261210T134500Z');
    expect(ics).toContain('LOCATION:https://meet.google.com/abc-defg-hij');
    expect(ics).toContain('ATTENDEE;ROLE=REQ-PARTICIPANT;RSVP=TRUE:mailto:juan@correo.cl');
    expect(ics.trim().endsWith('END:VCALENDAR')).toBe(true);
  });

  it('escapa comas y saltos de línea según RFC 5545.', () => {
    const ics = generarIcsEntrevista({ ...base, modalidad: 'Presencial', lugar: 'Ruta 5, km 1020' });

    expect(ics).toContain('LOCATION:Ruta 5\\, km 1020');
    expect(ics).toMatch(/DESCRIPTION:[^\r\n]*\\n/);
  });
});
