import { Link, useNavigate } from 'react-router-dom';
import '../Inicio.css';
import './InicioDroidTycoon.css';

function InicioDroidTycoon() {
  const navigate = useNavigate();

  return (
    <main className="inicio-container inicio-droid-tycoon">
      <button
        type="button"
        className="inicio-droid-tycoon-back"
        onClick={() => navigate('/')}
      >
        ← Volver a Programas
      </button>

      <h1>Droid Tycoon</h1>

      <div className="inicio-cards">
        <Link to="/droid-tycoon/administrador" className="inicio-card">
          <div className="inicio-card-image inicio-droid-tycoon-option-icon">
            <img src="/imagenesSprites/administradorSprites.png" alt="" />
          </div>
          <div className="inicio-card-content">
            <h3>Administrar Droid Tycoon</h3>
            <p>Gestiona nombres, materiales, rarezas y costos.</p>
          </div>
        </Link>

        <Link to="/droid-tycoon/droidex" className="inicio-card">
          <div className="inicio-card-image">
            <img src="/imagenesGeneral/LogoDroidTycoon.png" alt="" />
          </div>
          <div className="inicio-card-content">
            <h3>Droidex y Scourgedex</h3>
            <p>Explora y completa tu colección de droides.</p>
          </div>
        </Link>

        <Link to="/droid-tycoon/informacion" className="inicio-card">
          <div className="inicio-card-image inicio-droid-tycoon-option-icon">
            <span aria-hidden="true">🔗</span>
          </div>
          <div className="inicio-card-content">
            <h3>Información de Droid Tycoon</h3>
            <p>Consulta ventajas, renacimientos y fusiones.</p>
          </div>
        </Link>
      </div>
    </main>
  );
}

export default InicioDroidTycoon;
