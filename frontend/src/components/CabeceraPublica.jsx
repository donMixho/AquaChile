import { Link } from 'react-router-dom';
import LogoAquaChile from './LogoAquaChile';

const CabeceraPublica = () => (
  <header className="border-b-4 border-aqua-orange bg-white">
    <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
      <Link to="/ofertas" aria-label="Portal de ofertas AquaChile">
        <LogoAquaChile />
      </Link>
      <Link
        to="/login"
        className="rounded-lg border border-aqua-dark px-4 py-2 text-sm font-bold text-aqua-dark no-underline hover:bg-aqua-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aqua-orange"
      >
        Acceso equipo interno
      </Link>
    </div>
  </header>
);

export default CabeceraPublica;
