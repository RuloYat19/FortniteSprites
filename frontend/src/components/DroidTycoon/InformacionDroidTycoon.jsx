import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  droidesService,
  fusionesService,
  materialDroidTycoonService,
  reglasFusionService,
  renacimientosService,
  ventajasDroideService,
} from '../../services/api';
import ComboboxFiltrable from './ComboboxFiltrable';
import ConfirmModal from '../ConfirmModal';
import './Droidex.css';
import './InformacionDroidTycoon.css';

const TAMANO_PAGINA = 1000;
const UNIDADES_CREDITOS = ['K', 'M', 'B', 'T', 'Qa'];

function leerEnteroEnv(valor, alternativa) {
  const numero = Number(valor);
  return Number.isInteger(numero) ? numero : alternativa;
}

const CICLO_ACTUAL = leerEnteroEnv(import.meta.env.VITE_CICLO_ACTUAL, 1);
const RENACIMIENTO_ACTUAL = leerEnteroEnv(import.meta.env.VITE_RENACIMIENTO_ACTUAL, 0);
const CICLOS_RENACIMIENTO = [...new Set([1, 2, 3, 4, 5, 6, CICLO_ACTUAL])]
  .sort((a, b) => a - b);

function separarCantidadCreditos(valor) {
  const texto = String(valor ?? '').trim();
  const unidad = UNIDADES_CREDITOS.find((opcion) => (
    texto.toLocaleLowerCase('es').endsWith(opcion.toLocaleLowerCase('es'))
  ));

  return unidad
    ? { cantidad: texto.slice(0, -unidad.length).trim(), unidad }
    : { cantidad: texto, unidad: '' };
}

function formatearCantidadCreditos(valor) {
  const texto = String(valor ?? '').trim();
  const { cantidad, unidad } = separarCantidadCreditos(texto);
  if (unidad) return `${cantidad}${unidad}`;

  let cantidadNumerica = Number(texto);
  if (!texto || !Number.isFinite(cantidadNumerica)) return texto;

  let indiceUnidad = -1;
  while (Math.abs(cantidadNumerica) >= 1000 && indiceUnidad < UNIDADES_CREDITOS.length - 1) {
    cantidadNumerica /= 1000;
    indiceUnidad += 1;
  }

  if (indiceUnidad < 0) return texto;

  cantidadNumerica = Number(cantidadNumerica.toFixed(2));
  if (
    Math.abs(cantidadNumerica) >= 1000
    && indiceUnidad < UNIDADES_CREDITOS.length - 1
  ) {
    cantidadNumerica /= 1000;
    indiceUnidad += 1;
  }

  return `${cantidadNumerica}${UNIDADES_CREDITOS[indiceUnidad]}`;
}

async function cargarTodosLosRegistros(servicio) {
  const registros = [];
  let skip = 0;

  while (true) {
    const response = await servicio({ skip, limit: TAMANO_PAGINA });
    registros.push(...response.data);

    if (response.data.length < TAMANO_PAGINA) return registros;
    skip += TAMANO_PAGINA;
  }
}

function normalizarNombre(nombre) {
  return String(nombre ?? '').trim().toLocaleLowerCase('es');
}

function normalizarRarezaVentaja(rareza) {
  return String(rareza ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLocaleLowerCase('es');
}

function obtenerUrlImagen(ruta) {
  if (!ruta) return null;
  if (/^(https?:|data:)/i.test(ruta)) return ruta;
  return `/${ruta.replace(/^\.?\//, '')}`;
}

function ImagenDroide({ droide, nombre, material, puedeVender = false }) {
  const [imagenFallida, setImagenFallida] = useState(false);
  const url = obtenerUrlImagen(droide?.nombreArchivoImagen);

  return (
    <span className={`informacion-fusion-droid-image${material ? ' informacion-renacimiento-droid' : ''}`}>
      <span className="informacion-renacimiento-image">
        {puedeVender && <span className="informacion-renacimiento-sale-ribbon">Vendalo</span>}
        {url && !imagenFallida ? (
          <img
            src={url}
            alt={nombre}
            loading="lazy"
            onError={() => setImagenFallida(true)}
          />
        ) : (
          <span aria-hidden="true">🤖</span>
        )}
      </span>
      <small>{nombre}</small>
      {material && <small className="informacion-renacimiento-material">{material}</small>}
    </span>
  );
}

function ImagenDroideBusqueda({ numero, nombre, droide }) {
  const [imagenFallida, setImagenFallida] = useState(false);
  const url = obtenerUrlImagen(droide?.nombreArchivoImagen);

  return (
    <div className="droidex-fusion-modal-droid">
      <small>Droide {numero}</small>
      {url && !imagenFallida ? (
        <img
          src={url}
          alt={nombre}
          loading="lazy"
          onError={() => setImagenFallida(true)}
        />
      ) : (
        <span className="droidex-fusion-modal-fallback" aria-hidden="true">🤖</span>
      )}
      <strong>{nombre}</strong>
    </div>
  );
}

function InformacionDroidTycoon() {
  const navigate = useNavigate();
  const [seccionActiva, setSeccionActiva] = useState('fusiones');
  const [vistaFusion, setVistaFusion] = useState('recetas');
  const [fusiones, setFusiones] = useState([]);
  const [reglas, setReglas] = useState([]);
  const [ventajas, setVentajas] = useState([]);
  const [renacimientos, setRenacimientos] = useState([]);
  const [cicloRenacimientoFiltro, setCicloRenacimientoFiltro] = useState(
    String(CICLO_ACTUAL),
  );
  const [materiales, setMateriales] = useState([]);
  const [droides, setDroides] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [intentoCarga, setIntentoCarga] = useState(0);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [tipoRegistro, setTipoRegistro] = useState('recetas');
  const [nuevoRegistro, setNuevoRegistro] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [errorFormulario, setErrorFormulario] = useState('');
  const [registroEditando, setRegistroEditando] = useState(null);
  const [registroAEliminar, setRegistroAEliminar] = useState(null);
  const [eliminandoId, setEliminandoId] = useState(null);
  const [errorOperacion, setErrorOperacion] = useState('');
  const [movimientoPendiente, setMovimientoPendiente] = useState(null);
  const [cantidadMovimiento, setCantidadMovimiento] = useState('1');
  const [moviendo, setMoviendo] = useState(false);
  const [errorMovimiento, setErrorMovimiento] = useState('');
  const [modalBuscarDroideAbierto, setModalBuscarDroideAbierto] = useState(false);
  const [criteriosBusquedaDroide, setCriteriosBusquedaDroide] = useState({
    nombre: '',
    material: '',
  });
  const [resultadosBusquedaDroide, setResultadosBusquedaDroide] = useState(null);
  const [errorBusquedaDroide, setErrorBusquedaDroide] = useState('');

  const cargarDatos = useCallback(async () => {
    try {
      const [
        registrosFusion,
        registrosReglas,
        registrosDroides,
        registrosRenacimientos,
        registrosMateriales,
        registrosVentajas,
      ] = await Promise.all([
        cargarTodosLosRegistros(fusionesService.getAll),
        cargarTodosLosRegistros(reglasFusionService.getAll),
        cargarTodosLosRegistros(droidesService.getAll),
        cargarTodosLosRegistros(renacimientosService.getAll),
        cargarTodosLosRegistros(materialDroidTycoonService.getAll),
        cargarTodosLosRegistros(ventajasDroideService.getAll),
      ]);
      setFusiones(registrosFusion);
      setReglas(registrosReglas);
      setDroides(registrosDroides);
      setRenacimientos(registrosRenacimientos);
      setMateriales(registrosMateriales);
      setVentajas(registrosVentajas);
    } catch (errorCarga) {
      console.error('Error al cargar la información de Droid Tycoon:', errorCarga);
      setError('No se pudo cargar la información de Droid Tycoon. Intenta de nuevo.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos, intentoCarga]);

  const droidesPorNombre = useMemo(
    () => new Map(droides.map((droide) => [normalizarNombre(droide.nombre), droide])),
    [droides],
  );

  const fusionesOrdenadas = useMemo(
    () => [...fusiones].sort((a, b) => a.numeroOrden - b.numeroOrden || a.id - b.id),
    [fusiones],
  );

  const reglasOrdenadas = useMemo(
    () => [...reglas].sort((a, b) => a.numeroOrden - b.numeroOrden || a.id - b.id),
    [reglas],
  );

  const ventajasOrdenadas = useMemo(
    () => [...ventajas].sort((a, b) => a.numeroOrden - b.numeroOrden || a.id - b.id),
    [ventajas],
  );

  const ventajasGenerales = useMemo(
    () => ventajasOrdenadas.filter((ventaja) => {
      const rareza = normalizarRarezaVentaja(ventaja.rareza);
      return rareza === 'normal' || rareza === 'arcoiris';
    }),
    [ventajasOrdenadas],
  );

  const ventajasIconicas = useMemo(
    () => ventajasOrdenadas.filter(
      (ventaja) => normalizarRarezaVentaja(ventaja.rareza) === 'iconicas',
    ),
    [ventajasOrdenadas],
  );

  const renacimientosOrdenados = useMemo(
    () => [...renacimientos].sort(
      (a, b) => a.ciclo - b.ciclo || a.numeroOrden - b.numeroOrden || a.id - b.id,
    ),
    [renacimientos],
  );

  const renacimientosFiltrados = useMemo(
    () => cicloRenacimientoFiltro === 'todos'
      ? renacimientosOrdenados
      : renacimientosOrdenados.filter(
        (renacimiento) => String(renacimiento.ciclo) === cicloRenacimientoFiltro,
      ),
    [cicloRenacimientoFiltro, renacimientosOrdenados],
  );

  const renacimientosPorCiclo = useMemo(
    () => renacimientosOrdenados.reduce((grupos, renacimiento) => {
      const ciclo = String(renacimiento.ciclo);
      grupos.set(ciclo, [...(grupos.get(ciclo) ?? []), renacimiento]);
      return grupos;
    }, new Map()),
    [renacimientosOrdenados],
  );

  const materialesOpciones = useMemo(
    () => [...materiales]
      .sort((a, b) => a.numeroOrden - b.numeroOrden || a.id - b.id)
      .map((material) => ({
        id: `material-${material.id}`,
        value: material.material,
        label: material.material,
      })),
    [materiales],
  );

  const ordenMaterialPorNombre = useMemo(
    () => new Map(materiales.map((material) => [
      normalizarNombre(material.material),
      Number(material.numeroOrden),
    ])),
    [materiales],
  );

  const droidesOrdenados = useMemo(
    () => [...droides].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    [droides],
  );

  const droidesOpciones = useMemo(
    () => droidesOrdenados.map((droide) => ({
      id: `droide-${droide.id}`,
      value: droide.nombre,
      label: droide.nombre,
      secondary: droide.rareza,
      item: droide,
    })),
    [droidesOrdenados],
  );

  const obtenerOpcionesDroides = (valor) => (
    valor && !droidesOpciones.some((opcion) => opcion.value === valor)
      ? [...droidesOpciones, {
        id: `droide-actual-${normalizarNombre(valor)}`,
        value: valor,
        label: valor,
      }]
      : droidesOpciones
  );

  const obtenerOpcionesMateriales = (valor) => (
    valor && !materialesOpciones.some((opcion) => opcion.value === valor)
      ? [...materialesOpciones, {
        id: `material-actual-${normalizarNombre(valor)}`,
        value: valor,
        label: valor,
      }]
      : materialesOpciones
  );

  const secciones = [
    { id: 'ventajas', etiqueta: 'Ventajas', icono: '✨' },
    { id: 'renacimientos', etiqueta: 'Renacimientos', icono: '♻️' },
    { id: 'fusiones', etiqueta: 'Fusiones', icono: '🔗' },
  ];

  const abrirFormulario = () => {
    const registros = vistaFusion === 'recetas' ? fusiones : reglas;
    const siguienteNumeroOrden = registros.reduce(
      (mayor, registro) => Math.max(mayor, Number(registro.numeroOrden) || 0),
      0,
    ) + 1;

    setTipoRegistro(vistaFusion);
    setNuevoRegistro(vistaFusion === 'recetas'
      ? {
        numeroOrden: String(siguienteNumeroOrden),
        droide1: '',
        droide2: '',
        droide3: '',
        droideResultante: '',
        rarezaResultante: '',
      }
      : { numeroOrden: String(siguienteNumeroOrden), descripcion: '' });
    setRegistroEditando(null);
    setErrorFormulario('');
    setErrorOperacion('');
    setModalAbierto(true);
  };

  const abrirFormularioRenacimiento = () => {
    const siguienteNumeroOrden = renacimientos.reduce(
      (mayor, registro) => Math.max(mayor, Number(registro.numeroOrden) || 0),
      0,
    ) + 1;
    setTipoRegistro('renacimientos');
    setNuevoRegistro({
      ciclo: String(CICLO_ACTUAL),
      numeroOrden: String(siguienteNumeroOrden),
      cantidadCreditosValor: '',
      cantidadCreditosUnidad: 'K',
      droide1: '',
      material1: '',
      sePuedeVenderDroide1: false,
      droide2: '',
      material2: '',
      sePuedeVenderDroide2: false,
      droide3: '',
      material3: '',
      sePuedeVenderDroide3: false,
      cantidadCristalesNovaRenacimiento: '',
      cantidadCristalesNovaSuperRenacimiento: '',
      cantidadAumentadaCreditos: '',
      cantidadAumentadaXP: '',
    });
    setRegistroEditando(null);
    setErrorFormulario('');
    setErrorOperacion('');
    setModalAbierto(true);
  };

  const abrirFormularioVentaja = () => {
    const siguienteNumeroOrden = ventajas.reduce(
      (mayor, ventaja) => Math.max(mayor, Number(ventaja.numeroOrden) || 0),
      0,
    ) + 1;
    setTipoRegistro('ventajas');
    setNuevoRegistro({
      numeroOrden: String(siguienteNumeroOrden),
      nombreVentaja: '',
      nombreDroide: '',
      rareza: 'Normal',
      descripcion: '',
    });
    setRegistroEditando(null);
    setErrorFormulario('');
    setErrorOperacion('');
    setModalAbierto(true);
  };

  const abrirBusquedaDroide = () => {
    setCriteriosBusquedaDroide({ nombre: '', material: '' });
    setResultadosBusquedaDroide(null);
    setErrorBusquedaDroide('');
    setModalBuscarDroideAbierto(true);
  };

  const cerrarBusquedaDroide = () => {
    setModalBuscarDroideAbierto(false);
    setErrorBusquedaDroide('');
  };

  const buscarDroideEnRenacimientos = (event) => {
    event.preventDefault();
    setErrorBusquedaDroide('');

    const nombreDroide = criteriosBusquedaDroide.nombre.trim();
    const nombreMaterial = criteriosBusquedaDroide.material.trim();
    const ordenMaterialIngresado = ordenMaterialPorNombre.get(
      normalizarNombre(nombreMaterial),
    );

    if (!nombreDroide || !nombreMaterial || !Number.isFinite(ordenMaterialIngresado)) {
      setResultadosBusquedaDroide(null);
      setErrorBusquedaDroide('Selecciona un droide y un material válidos.');
      return;
    }

    const coincidencias = renacimientosOrdenados.filter((renacimiento) => (
      Number(renacimiento.ciclo) === CICLO_ACTUAL
      && Number(renacimiento.numeroOrden) > RENACIMIENTO_ACTUAL
      && [1, 2, 3].some((numeroDroide) => {
        const nombreRequerido = renacimiento[`droide${numeroDroide}`];
        const materialRequerido = renacimiento[`material${numeroDroide}`];
        const ordenMaterialRequerido = ordenMaterialPorNombre.get(
          normalizarNombre(materialRequerido),
        );

        return normalizarNombre(nombreRequerido) === normalizarNombre(nombreDroide)
          && Number.isFinite(ordenMaterialRequerido)
          && ordenMaterialRequerido <= ordenMaterialIngresado;
      })
    ));

    setResultadosBusquedaDroide(coincidencias);
  };

  const abrirEdicionRenacimiento = (registro) => {
    const { cantidad, unidad } = separarCantidadCreditos(registro.cantidadCreditos);
    setTipoRegistro('renacimientos');
    setRegistroEditando({ id: registro.id, tipo: 'renacimientos' });
    setNuevoRegistro({
      ciclo: String(registro.ciclo),
      numeroOrden: String(registro.numeroOrden),
      cantidadCreditosValor: cantidad,
      cantidadCreditosUnidad: unidad,
      droide1: registro.droide1,
      material1: registro.material1,
      sePuedeVenderDroide1: Boolean(registro.sePuedeVenderDroide1),
      droide2: registro.droide2,
      material2: registro.material2,
      sePuedeVenderDroide2: Boolean(registro.sePuedeVenderDroide2),
      droide3: registro.droide3,
      material3: registro.material3,
      sePuedeVenderDroide3: Boolean(registro.sePuedeVenderDroide3),
      cantidadCristalesNovaRenacimiento: String(registro.cantidadCristalesNovaRenacimiento),
      cantidadCristalesNovaSuperRenacimiento: String(registro.cantidadCristalesNovaSuperRenacimiento),
      cantidadAumentadaCreditos: String(registro.cantidadAumentadaCreditos),
      cantidadAumentadaXP: String(registro.cantidadAumentadaXP),
    });
    setErrorFormulario('');
    setErrorOperacion('');
    setModalAbierto(true);
  };

  const abrirEdicion = (tipo, registro) => {
    setTipoRegistro(tipo);
    setRegistroEditando({ id: registro.id, tipo });
    setNuevoRegistro(tipo === 'recetas'
      ? {
        numeroOrden: String(registro.numeroOrden),
        droide1: registro.droide1,
        droide2: registro.droide2,
        droide3: registro.droide3,
        droideResultante: registro.droideResultante,
        rarezaResultante: registro.rarezaResultante,
      }
      : {
        numeroOrden: String(registro.numeroOrden),
        descripcion: registro.descripcion,
      });
    setErrorFormulario('');
    setErrorOperacion('');
    setModalAbierto(true);
  };

  const cerrarFormulario = () => {
    if (guardando) return;
    setModalAbierto(false);
    setRegistroEditando(null);
    setErrorFormulario('');
  };

  const manejarCambioFormulario = (event) => {
    const { name, value } = event.target;
    setNuevoRegistro((actual) => ({ ...actual, [name]: value }));
  };

  const manejarCambioCheckbox = (event) => {
    const { name, checked } = event.target;
    setNuevoRegistro((actual) => ({ ...actual, [name]: checked }));
  };

  const guardarRegistro = async (event) => {
    event.preventDefault();
    setErrorFormulario('');

    const camposTexto = tipoRegistro === 'recetas'
      ? ['droide1', 'droide2', 'droide3', 'droideResultante', 'rarezaResultante']
      : tipoRegistro === 'renacimientos'
        ? ['droide1', 'material1', 'droide2', 'material2', 'droide3', 'material3']
        : tipoRegistro === 'ventajas'
          ? ['nombreVentaja', 'nombreDroide', 'rareza', 'descripcion']
          : ['descripcion'];

    if (camposTexto.some((campo) => !nuevoRegistro[campo]?.trim())) {
      setErrorFormulario(tipoRegistro === 'recetas'
        ? 'Selecciona los droides de la lista y completa todos los campos antes de guardar.'
        : 'Completa todos los campos antes de guardar.');
      return;
    }

    const numeroOrden = Number(nuevoRegistro.numeroOrden);
    if (!Number.isInteger(numeroOrden) || numeroOrden < 0) {
      setErrorFormulario('El número de orden debe ser un entero igual o mayor que cero.');
      return;
    }

    let cantidadCreditosFormateada = '';
    if (tipoRegistro === 'renacimientos') {
      const camposNumericos = [
        'ciclo',
        'cantidadCristalesNovaRenacimiento',
        'cantidadCristalesNovaSuperRenacimiento',
        'cantidadAumentadaCreditos',
        'cantidadAumentadaXP',
      ];
      const valoresInvalidos = camposNumericos.some((campo) => (
        !Number.isInteger(Number(nuevoRegistro[campo])) || Number(nuevoRegistro[campo]) < 0
      ));

      if (valoresInvalidos) {
        setErrorFormulario('El ciclo y las cantidades deben ser números enteros iguales o mayores que cero.');
        return;
      }

      const cantidadCreditos = nuevoRegistro.cantidadCreditosValor?.trim() || '';
      const unidadCreditos = nuevoRegistro.cantidadCreditosUnidad || '';
      if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(cantidadCreditos)) {
        setErrorFormulario('La cantidad de créditos debe ser un número válido, por ejemplo 10 o 15.2.');
        return;
      }

      if (unidadCreditos && !UNIDADES_CREDITOS.includes(unidadCreditos)) {
        setErrorFormulario('Selecciona una unidad válida para la cantidad de créditos.');
        return;
      }

      cantidadCreditosFormateada = `${cantidadCreditos}${unidadCreditos}`;
      if (cantidadCreditosFormateada.length > 50) {
        setErrorFormulario('La cantidad de créditos debe tener como máximo 50 caracteres.');
        return;
      }
    }

    setGuardando(true);
    try {
      if (tipoRegistro === 'recetas') {
        const datos = {
          numeroOrden,
          droide1: nuevoRegistro.droide1.trim(),
          droide2: nuevoRegistro.droide2.trim(),
          droide3: nuevoRegistro.droide3.trim(),
          droideResultante: nuevoRegistro.droideResultante.trim(),
          rarezaResultante: nuevoRegistro.rarezaResultante.trim(),
        };
        const response = registroEditando
          ? await fusionesService.update(registroEditando.id, datos)
          : await fusionesService.create(datos);
        setFusiones((actuales) => registroEditando
          ? actuales.map((registro) => (
            registro.id === registroEditando.id ? response.data : registro
          ))
          : [...actuales, response.data]);
      } else if (tipoRegistro === 'renacimientos') {
        const datos = {
          ciclo: Number(nuevoRegistro.ciclo),
          numeroOrden,
          cantidadCreditos: cantidadCreditosFormateada,
          droide1: nuevoRegistro.droide1.trim(),
          material1: nuevoRegistro.material1.trim(),
          sePuedeVenderDroide1: Boolean(nuevoRegistro.sePuedeVenderDroide1),
          droide2: nuevoRegistro.droide2.trim(),
          material2: nuevoRegistro.material2.trim(),
          sePuedeVenderDroide2: Boolean(nuevoRegistro.sePuedeVenderDroide2),
          droide3: nuevoRegistro.droide3.trim(),
          material3: nuevoRegistro.material3.trim(),
          sePuedeVenderDroide3: Boolean(nuevoRegistro.sePuedeVenderDroide3),
          cantidadCristalesNovaRenacimiento: Number(nuevoRegistro.cantidadCristalesNovaRenacimiento),
          cantidadCristalesNovaSuperRenacimiento: Number(nuevoRegistro.cantidadCristalesNovaSuperRenacimiento),
          cantidadAumentadaCreditos: Number(nuevoRegistro.cantidadAumentadaCreditos),
          cantidadAumentadaXP: Number(nuevoRegistro.cantidadAumentadaXP),
        };
        const response = registroEditando
          ? await renacimientosService.update(registroEditando.id, datos)
          : await renacimientosService.create(datos);
        setRenacimientos((actuales) => registroEditando
          ? actuales.map((registro) => (
            registro.id === registroEditando.id ? response.data : registro
          ))
          : [...actuales, response.data]);
      } else if (tipoRegistro === 'ventajas') {
        const datos = {
          numeroOrden,
          nombreVentaja: nuevoRegistro.nombreVentaja.trim(),
          nombreDroide: nuevoRegistro.nombreDroide.trim(),
          rareza: nuevoRegistro.rareza.trim(),
          'descripción': nuevoRegistro.descripcion.trim(),
        };
        const response = await ventajasDroideService.create(datos);
        setVentajas((actuales) => [...actuales, response.data]);
      } else {
        const datos = {
          numeroOrden,
          descripcion: nuevoRegistro.descripcion.trim(),
        };
        const response = registroEditando
          ? await reglasFusionService.update(registroEditando.id, datos)
          : await reglasFusionService.create(datos);
        setReglas((actuales) => registroEditando
          ? actuales.map((registro) => (
            registro.id === registroEditando.id ? response.data : registro
          ))
          : [...actuales, response.data]);
      }
      setModalAbierto(false);
      setRegistroEditando(null);
      setErrorFormulario('');
    } catch (errorGuardado) {
      console.error(
        registroEditando
          ? `Error al actualizar un registro de ${tipoRegistro}:`
          : `Error al agregar un registro de ${tipoRegistro}:`,
        errorGuardado,
      );
      const detalle = errorGuardado.response?.data?.detail;
      setErrorFormulario(
        typeof detalle === 'string'
          ? detalle
          : 'No se pudo guardar el registro. Revisa los datos e intenta de nuevo.',
      );
    } finally {
      setGuardando(false);
    }
  };

  const eliminarRegistro = async () => {
    if (!registroAEliminar) return;

    const registro = registroAEliminar;
    const clave = `${registro.tipo}-${registro.id}`;
    setRegistroAEliminar(null);
    setEliminandoId(clave);
    setErrorOperacion('');

    try {
      if (registro.tipo === 'recetas') {
        await fusionesService.delete(registro.id);
        setFusiones((actuales) => actuales.filter((fusion) => fusion.id !== registro.id));
      } else if (registro.tipo === 'renacimientos') {
        await renacimientosService.delete(registro.id);
        setRenacimientos((actuales) => actuales.filter((renacimiento) => renacimiento.id !== registro.id));
      } else {
        await reglasFusionService.delete(registro.id);
        setReglas((actuales) => actuales.filter((regla) => regla.id !== registro.id));
      }
    } catch (errorEliminacion) {
      console.error(`Error al eliminar un registro de ${registro.tipo}:`, errorEliminacion);
      setErrorOperacion(
        registro.tipo === 'renacimientos'
          ? 'No se pudo eliminar el renacimiento. Intenta de nuevo.'
          : `No se pudo eliminar ${registro.tipo === 'recetas' ? 'la receta' : 'la regla'} de fusión. Intenta de nuevo.`,
      );
    } finally {
      setEliminandoId(null);
    }
  };

  const abrirMovimiento = (tipo, registro, direccion) => {
    setMovimientoPendiente({ tipo, registro, direccion });
    setCantidadMovimiento('1');
    setErrorMovimiento('');
  };

  const cerrarMovimiento = () => {
    if (moviendo) return;
    setMovimientoPendiente(null);
    setErrorMovimiento('');
  };

  const ejecutarMovimiento = async (event) => {
    event.preventDefault();
    if (!movimientoPendiente) return;

    const cantidad = Number(cantidadMovimiento);
    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      setErrorMovimiento('Ingresa una cantidad de posiciones mayor que cero.');
      return;
    }

    const { tipo, registro, direccion } = movimientoPendiente;
    const registrosOrigen = tipo === 'recetas'
      ? fusiones
      : tipo === 'renacimientos'
        ? renacimientos.filter((renacimiento) => renacimiento.ciclo === registro.ciclo)
        : reglas;
    const registros = [...registrosOrigen]
      .sort((a, b) => a.numeroOrden - b.numeroOrden || a.id - b.id);
    const posicionActual = registros.findIndex((item) => item.id === registro.id);
    if (posicionActual < 0) {
      setErrorMovimiento('No se encontró el registro que deseas mover. Cierra y vuelve a intentarlo.');
      return;
    }

    const nuevaPosicion = direccion === 'arriba'
      ? Math.max(0, posicionActual - cantidad)
      : Math.min(registros.length - 1, posicionActual + cantidad);

    if (nuevaPosicion === posicionActual) {
      cerrarMovimiento();
      return;
    }

    const ordenados = [...registros];
    const [registroMovido] = ordenados.splice(posicionActual, 1);
    ordenados.splice(nuevaPosicion, 0, registroMovido);
    const servicio = tipo === 'recetas'
      ? fusionesService
      : tipo === 'renacimientos'
        ? renacimientosService
        : reglasFusionService;

    setMoviendo(true);
    setErrorMovimiento('');
    try {
      for (const [indice, item] of ordenados.entries()) {
        const numeroOrden = indice + 1;
        if (item.numeroOrden !== numeroOrden) {
          await servicio.update(item.id, { numeroOrden });
        }
      }

      const actualizados = ordenados.map((item, indice) => ({
        ...item,
        numeroOrden: indice + 1,
      }));
      if (tipo === 'recetas') {
        setFusiones(actualizados);
      } else if (tipo === 'renacimientos') {
        const ordenActualizado = new Map(actualizados.map((item) => [item.id, item]));
        setRenacimientos((actuales) => actuales.map(
          (item) => ordenActualizado.get(item.id) ?? item,
        ));
      } else {
        setReglas(actualizados);
      }
      setMovimientoPendiente(null);
    } catch (errorReordenamiento) {
      console.error('Error al reordenar un registro de fusión:', errorReordenamiento);
      try {
        const registrosRecargados = await cargarTodosLosRegistros(servicio.getAll);
        if (tipo === 'recetas') {
          setFusiones(registrosRecargados);
        } else if (tipo === 'renacimientos') {
          setRenacimientos(registrosRecargados);
        } else {
          setReglas(registrosRecargados);
        }
        const registroRecargado = registrosRecargados.find((item) => item.id === registro.id);
        if (registroRecargado) {
          setMovimientoPendiente((actual) => (
            actual ? { ...actual, registro: registroRecargado } : actual
          ));
        }
        setErrorMovimiento(
          tipo === 'renacimientos'
            ? 'El movimiento no se completó por completo; se actualizó la lista de renacimientos con el orden guardado.'
            : 'El movimiento no se completó por completo; se actualizó la lista con el orden guardado.',
        );
      } catch (errorRecarga) {
        console.error(`Error al recargar el orden de ${tipo}:`, errorRecarga);
        setErrorMovimiento('No se pudo completar ni recargar el movimiento. Intenta de nuevo.');
      }
    } finally {
      setMoviendo(false);
    }
  };

  return (
    <div className="droidex-layout">
      <aside className="droidex-sidebar">
        <div className="droidex-sidebar-header">
          <img src="/imagenesGeneral/LogoDroidTycoon.png" alt="" />
          <div>
            <h2>Droid Tycoon</h2>
            <span>Información</span>
          </div>
        </div>

        <nav className="droidex-sidebar-nav" aria-label="Secciones de Droid Tycoon">
          <span className="droidex-nav-heading">Información</span>
          {secciones.map((seccion) => (
            <button
              type="button"
              key={seccion.id}
              className={seccionActiva === seccion.id ? 'active' : ''}
              aria-current={seccionActiva === seccion.id ? 'page' : undefined}
              onClick={() => setSeccionActiva(seccion.id)}
            >
              <span aria-hidden="true">{seccion.icono}</span>
              <span>{seccion.etiqueta}</span>
              {seccion.id === 'fusiones' && (
                <span className="droidex-nav-count">{fusiones.length + reglas.length}</span>
              )}
              {seccion.id === 'renacimientos' && (
                <span className="droidex-nav-count">{renacimientosFiltrados.length}</span>
              )}
              {seccion.id === 'ventajas' && (
                <span className="droidex-nav-count">{ventajas.length}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="droidex-sidebar-footer">
          <button type="button" onClick={() => navigate('/droid-tycoon')}>
            ← Menú Droid Tycoon
          </button>
        </div>
      </aside>

      <main className="droidex-main">
        <header className="droidex-header">
          <div>
            <p className="droidex-eyebrow">Droid Tycoon</p>
            <h1>
              {secciones.find((seccion) => seccion.id === seccionActiva)?.etiqueta}
            </h1>
            <p className="droidex-subtitle">
              {seccionActiva === 'fusiones'
                ? 'Consulta las recetas y reglas disponibles para fusionar droides.'
                : seccionActiva === 'renacimientos'
                  ? 'Consulta las recetas, requisitos y recompensas de cada renacimiento.'
                  : seccionActiva === 'ventajas'
                    ? 'Consulta las ventajas generales e icónicas de los droides.'
                : `La información de ${secciones.find((seccion) => seccion.id === seccionActiva)?.etiqueta.toLowerCase()} estará disponible próximamente.`}
            </p>
          </div>
          {seccionActiva === 'fusiones' && (
            <div className="droidex-header-stat">
              <span>{fusiones.length}</span>
              <small>Recetas</small>
            </div>
          )}
          {seccionActiva === 'renacimientos' && (
            <div className="informacion-renacimiento-header-stats">
              <div className="droidex-header-stat">
                <span>{renacimientosFiltrados.length}</span>
                <small>Renacimientos</small>
              </div>
              <div className="droidex-header-stat">
                <span>{RENACIMIENTO_ACTUAL}</span>
                <small># Renacimiento actual</small>
              </div>
            </div>
          )}
          {seccionActiva === 'ventajas' && (
            <div className="droidex-header-stat">
              <span>{ventajas.length}</span>
              <small>Ventajas</small>
            </div>
          )}
        </header>

        {seccionActiva === 'ventajas' ? (
          <>
            <div className="informacion-ventajas-controls">
              <button
                type="button"
                className="informacion-fusion-add-button"
                onClick={abrirFormularioVentaja}
                disabled={cargando || Boolean(error)}
              >
                + Agregar ventaja
              </button>
            </div>
            <div className="informacion-ventajas-secciones">
              {error ? (
              <div className="droidex-error" role="alert">
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setCargando(true);
                    setIntentoCarga((intento) => intento + 1);
                  }}
                >
                  Reintentar
                </button>
              </div>
              ) : cargando ? (
                <div className="droidex-message" role="status">Cargando ventajas...</div>
              ) : (
                [
                  { titulo: 'Ventajas Generales', registros: ventajasGenerales },
                  { titulo: 'Ventajas Icónicas', registros: ventajasIconicas },
                ].map(({ titulo, registros }) => (
                  <section className="informacion-ventajas-grupo" key={titulo}>
                    <header className="informacion-ventajas-grupo-header">
                      <h2>{titulo}</h2>
                      <span>{registros.length}</span>
                    </header>
                    {registros.length === 0 ? (
                      <div className="droidex-message">
                        Todavía no hay ventajas registradas en esta sección.
                      </div>
                    ) : (
                      <div className="informacion-ventajas-list">
                        {registros.map((ventaja) => {
                          const droide = droidesPorNombre.get(
                            normalizarNombre(ventaja.nombreDroide),
                          );
                          const urlImagen = obtenerUrlImagen(droide?.nombreArchivoImagen);

                          return (
                            <article className="informacion-ventaja-card" key={ventaja.id}>
                              <div className="informacion-ventaja-meta">
                                <span>#{ventaja.numeroOrden}</span>
                                <span className="informacion-ventaja-rarity">
                                  {ventaja.rareza}
                                </span>
                              </div>
                              <div className="informacion-ventaja-content">
                                <h3>
                                  {ventaja.nombreVentaja}
                                  {normalizarRarezaVentaja(ventaja.rareza) === 'iconicas' && (
                                    <span className="informacion-ventaja-title-droide">
                                      {' · '}{ventaja.nombreDroide}
                                    </span>
                                  )}
                                </h3>
                                <p>{ventaja.descripción}</p>
                              </div>
                              <div className="informacion-ventaja-droide">
                                {urlImagen ? (
                                  <img src={urlImagen} alt={ventaja.nombreDroide} loading="lazy" />
                                ) : (
                                  <span aria-hidden="true">🤖</span>
                                )}
                                <small>{ventaja.nombreDroide}</small>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </section>
                ))
              )}
            </div>
          </>
        ) : seccionActiva === 'fusiones' ? (
          <>
            <div className="informacion-fusion-controls">
              <div className="informacion-fusion-tabs" role="tablist" aria-label="Información de fusiones">
                <button
                  type="button"
                  role="tab"
                  id="tab-recetas-fusion"
                  aria-selected={vistaFusion === 'recetas'}
                  aria-controls="panel-fusion"
                  className={vistaFusion === 'recetas' ? 'active' : ''}
                  onClick={() => setVistaFusion('recetas')}
                >
                  🔗 Recetas de Fusión
                </button>
                <button
                  type="button"
                  role="tab"
                  id="tab-reglas-fusion"
                  aria-selected={vistaFusion === 'reglas'}
                  aria-controls="panel-fusion"
                  className={vistaFusion === 'reglas' ? 'active' : ''}
                  onClick={() => setVistaFusion('reglas')}
                >
                  📜 Reglas de Fusión
                </button>
              </div>
              <button
                type="button"
                className="informacion-fusion-add-button"
                onClick={abrirFormulario}
                disabled={cargando || Boolean(error)}
              >
                + Agregar {vistaFusion === 'recetas' ? 'receta' : 'regla'}
              </button>
            </div>
            <section
              id="panel-fusion"
              role="tabpanel"
              aria-labelledby={vistaFusion === 'recetas' ? 'tab-recetas-fusion' : 'tab-reglas-fusion'}
            >
              {errorOperacion && (
                <div className="droidex-error" role="alert">
                  <span>{errorOperacion}</span>
                  <button type="button" onClick={() => setErrorOperacion('')}>
                    Cerrar
                  </button>
                </div>
              )}
              {error ? (
                <div className="droidex-error" role="alert">
                  <span>{error}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setCargando(true);
                      setIntentoCarga((intento) => intento + 1);
                    }}
                  >
                    Reintentar
                  </button>
                </div>
              ) : cargando ? (
                <div className="droidex-message" role="status">Cargando información de fusiones...</div>
              ) : vistaFusion === 'recetas' ? (
                fusionesOrdenadas.length === 0 ? (
                  <div className="droidex-message">Todavía no hay recetas de fusión registradas.</div>
                ) : (
                  <div className="informacion-fusion-list" aria-label="Recetas de fusión">
                    {fusionesOrdenadas.map((fusion, indice) => (
                      <article className="informacion-fusion-row" key={fusion.id}>
                        <div className="informacion-fusion-order">
                          <span>#{fusion.numeroOrden}</span>
                          <small>Receta</small>
                          <div className="informacion-fusion-row-actions">
                            <button
                              type="button"
                              aria-label={`Mover receta ${fusion.numeroOrden} hacia arriba`}
                              title="Mover hacia arriba"
                              disabled={indice === 0 || eliminandoId === `recetas-${fusion.id}`}
                              onClick={() => abrirMovimiento('recetas', fusion, 'arriba')}
                            >
                              ⬆️
                            </button>
                            <button
                              type="button"
                              aria-label={`Mover receta ${fusion.numeroOrden} hacia abajo`}
                              title="Mover hacia abajo"
                              disabled={indice === fusionesOrdenadas.length - 1 || eliminandoId === `recetas-${fusion.id}`}
                              onClick={() => abrirMovimiento('recetas', fusion, 'abajo')}
                            >
                              ⬇️
                            </button>
                            <button
                              type="button"
                              aria-label={`Editar receta ${fusion.numeroOrden}`}
                              title="Editar receta"
                              disabled={eliminandoId === `recetas-${fusion.id}`}
                              onClick={() => abrirEdicion('recetas', fusion)}
                            >
                              ✏️
                            </button>
                            <button
                              type="button"
                              className="delete"
                              aria-label={`Eliminar receta ${fusion.numeroOrden}`}
                              title="Eliminar receta"
                              disabled={eliminandoId === `recetas-${fusion.id}`}
                              onClick={() => setRegistroAEliminar({ ...fusion, tipo: 'recetas' })}
                            >
                              🗑️
                            </button>
                          </div>
                        </div>
                        <div className="informacion-fusion-components">
                          {[fusion.droide1, fusion.droide2, fusion.droide3].map((nombre, indiceDroide) => (
                            <Fragment key={`${fusion.id}-${indiceDroide}`}>
                              {indiceDroide > 0 && (
                                <span className="informacion-fusion-arrow" aria-hidden="true">+</span>
                              )}
                              <ImagenDroide
                                nombre={nombre}
                                droide={droidesPorNombre.get(normalizarNombre(nombre))}
                              />
                            </Fragment>
                          ))}
                        </div>
                        <span className="informacion-fusion-arrow" aria-hidden="true">→</span>
                        <div className="informacion-fusion-result">
                          <ImagenDroide
                            nombre={fusion.droideResultante}
                            droide={droidesPorNombre.get(normalizarNombre(fusion.droideResultante))}
                          />
                          <span className="droidex-rarity informacion-fusion-rarity">
                            {fusion.rarezaResultante}
                          </span>
                        </div>
                      </article>
                    ))}
                  </div>
                )
              ) : reglasOrdenadas.length === 0 ? (
                <div className="droidex-message">Todavía no hay reglas de fusión registradas.</div>
              ) : (
                <ol className="informacion-reglas-list" aria-label="Reglas de fusión">
                  {reglasOrdenadas.map((regla, indice) => (
                    <li key={regla.id}>
                      <div className="informacion-regla-meta">
                        <span className="informacion-regla-order">#{regla.numeroOrden}</span>
                        <div className="informacion-fusion-row-actions">
                          <button
                            type="button"
                            aria-label={`Mover regla ${regla.numeroOrden} hacia arriba`}
                            title="Mover hacia arriba"
                            disabled={indice === 0 || eliminandoId === `reglas-${regla.id}`}
                            onClick={() => abrirMovimiento('reglas', regla, 'arriba')}
                          >
                            ⬆️
                          </button>
                          <button
                            type="button"
                            aria-label={`Mover regla ${regla.numeroOrden} hacia abajo`}
                            title="Mover hacia abajo"
                            disabled={indice === reglasOrdenadas.length - 1 || eliminandoId === `reglas-${regla.id}`}
                            onClick={() => abrirMovimiento('reglas', regla, 'abajo')}
                          >
                            ⬇️
                          </button>
                          <button
                            type="button"
                            aria-label={`Editar regla ${regla.numeroOrden}`}
                            title="Editar regla"
                            disabled={eliminandoId === `reglas-${regla.id}`}
                            onClick={() => abrirEdicion('reglas', regla)}
                          >
                            ✏️
                          </button>
                          <button
                            type="button"
                            className="delete"
                            aria-label={`Eliminar regla ${regla.numeroOrden}`}
                            title="Eliminar regla"
                            disabled={eliminandoId === `reglas-${regla.id}`}
                            onClick={() => setRegistroAEliminar({ ...regla, tipo: 'reglas' })}
                          >
                            🗑️
                          </button>
                        </div>
                      </div>
                      <p>{regla.descripcion}</p>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </>
        ) : seccionActiva === 'renacimientos' ? (
          <>
            <div className="informacion-fusion-controls">
              <div className="informacion-fusion-tabs" role="tablist" aria-label="Información de renacimientos">
                <button
                  type="button"
                  role="tab"
                  id="tab-recetas-renacimiento"
                  aria-selected="true"
                  aria-controls="panel-renacimiento"
                  className="active"
                >
                  ♻️ Recetas de Renacimiento
                </button>
              </div>
              <label className="informacion-renacimiento-cycle-filter">
                <select
                  value={cicloRenacimientoFiltro}
                  onChange={(event) => setCicloRenacimientoFiltro(event.target.value)}
                  aria-label="Filtrar renacimientos por ciclo"
                >
                  <option value="todos">Todos los ciclos</option>
                  {CICLOS_RENACIMIENTO.map((ciclo) => (
                    <option key={ciclo} value={String(ciclo)}>Ciclo {ciclo}</option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="informacion-renacimiento-search-button"
                onClick={abrirBusquedaDroide}
                disabled={cargando || Boolean(error)}
              >
                🔎 Buscar Droide
              </button>
              <button
                type="button"
                className="informacion-fusion-add-button"
                onClick={abrirFormularioRenacimiento}
                disabled={cargando || Boolean(error)}
              >
                + Agregar renacimiento
              </button>
            </div>

            <section
              id="panel-renacimiento"
              role="tabpanel"
              aria-labelledby="tab-recetas-renacimiento"
            >
              {errorOperacion && (
                <div className="droidex-error" role="alert">
                  <span>{errorOperacion}</span>
                  <button type="button" onClick={() => setErrorOperacion('')}>
                    Cerrar
                  </button>
                </div>
              )}
              {error ? (
                <div className="droidex-error" role="alert">
                  <span>{error}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setCargando(true);
                      setIntentoCarga((intento) => intento + 1);
                    }}
                  >
                    Reintentar
                  </button>
                </div>
              ) : cargando ? (
                <div className="droidex-message" role="status">Cargando renacimientos...</div>
              ) : renacimientosOrdenados.length === 0 ? (
                <div className="droidex-message">Todavía no hay renacimientos registrados.</div>
              ) : renacimientosFiltrados.length === 0 ? (
                <div className="droidex-message">
                  No hay recetas de renacimiento para el ciclo {cicloRenacimientoFiltro}.
                </div>
              ) : (
                <div className="informacion-renacimiento-list" aria-label="Recetas de renacimiento">
                  {renacimientosFiltrados.map((renacimiento) => {
                    const renacimientosDelCiclo = renacimientosPorCiclo.get(
                      String(renacimiento.ciclo),
                    ) ?? [];
                    const indice = renacimientosDelCiclo.findIndex(
                      (item) => item.id === renacimiento.id,
                    );
                    const claveRenacimiento = `renacimientos-${renacimiento.id}`;

                    return (
                    <article className="informacion-renacimiento-row" key={renacimiento.id}>
                      <div className="informacion-renacimiento-cost">
                        <strong>#{renacimiento.numeroOrden}</strong>
                        <strong>{formatearCantidadCreditos(renacimiento.cantidadCreditos)} créditos</strong>
                        <div className="informacion-fusion-row-actions">
                          <button
                            type="button"
                            aria-label={`Mover renacimiento ${renacimiento.numeroOrden} del ciclo ${renacimiento.ciclo} hacia arriba`}
                            title="Mover hacia arriba"
                            disabled={indice === 0 || eliminandoId === claveRenacimiento}
                            onClick={() => abrirMovimiento('renacimientos', renacimiento, 'arriba')}
                          >
                            ⬆️
                          </button>
                          <button
                            type="button"
                            aria-label={`Mover renacimiento ${renacimiento.numeroOrden} del ciclo ${renacimiento.ciclo} hacia abajo`}
                            title="Mover hacia abajo"
                            disabled={
                              indice === renacimientosDelCiclo.length - 1
                              || eliminandoId === claveRenacimiento
                            }
                            onClick={() => abrirMovimiento('renacimientos', renacimiento, 'abajo')}
                          >
                            ⬇️
                          </button>
                          <button
                            type="button"
                            aria-label={`Editar renacimiento del ciclo ${renacimiento.ciclo}`}
                            title="Editar renacimiento"
                            disabled={eliminandoId === `renacimientos-${renacimiento.id}`}
                            onClick={() => abrirEdicionRenacimiento(renacimiento)}
                          >
                            ✏️
                          </button>
                          <button
                            type="button"
                            className="delete"
                            aria-label={`Eliminar renacimiento del ciclo ${renacimiento.ciclo}`}
                            title="Eliminar renacimiento"
                            disabled={eliminandoId === `renacimientos-${renacimiento.id}`}
                            onClick={() => setRegistroAEliminar({
                              ...renacimiento,
                              tipo: 'renacimientos',
                            })}
                          >
                            🗑️
                          </button>
                        </div>
                      </div>

                      <div className="informacion-renacimiento-droides">
                        {[1, 2, 3].map((numeroDroide) => (
                          <Fragment key={`${renacimiento.id}-${numeroDroide}`}>
                            {numeroDroide > 1 && (
                              <span className="informacion-fusion-arrow" aria-hidden="true">+</span>
                            )}
                            <ImagenDroide
                              nombre={renacimiento[`droide${numeroDroide}`]}
                              droide={droidesPorNombre.get(
                                normalizarNombre(renacimiento[`droide${numeroDroide}`]),
                              )}
                              material={renacimiento[`material${numeroDroide}`]}
                              puedeVender={renacimiento[`sePuedeVenderDroide${numeroDroide}`]}
                            />
                          </Fragment>
                        ))}
                      </div>

                      <div className="informacion-renacimiento-rewards">
                        {[
                          ['Cristales Nova', renacimiento.cantidadCristalesNovaRenacimiento, false],
                          ['Cristales Nova de Super Renacimiento', renacimiento.cantidadCristalesNovaSuperRenacimiento, false],
                          ['Aumento de créditos', renacimiento.cantidadAumentadaCreditos, true],
                          ['Aumento de XP', renacimiento.cantidadAumentadaXP, true],
                        ].map(([etiqueta, cantidad, esPorcentaje]) => (
                          <div className="informacion-renacimiento-reward" key={etiqueta}>
                            <small>{etiqueta}</small>
                            <strong>
                              {esPorcentaje ? '+' : ''}
                              {Number(cantidad).toLocaleString('es')}
                              {esPorcentaje ? '%' : ''}
                            </strong>
                          </div>
                        ))}
                      </div>
                    </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        ) : (
          <div className="droidex-message">
            Esta sección todavía no cuenta con información disponible.
          </div>
        )}

        {modalBuscarDroideAbierto && (
          <div
            className="droidex-modal-overlay"
            onClick={cerrarBusquedaDroide}
          >
            <section
              className="droidex-fusion-modal informacion-renacimiento-search-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="informacion-renacimiento-search-title"
              onClick={(event) => event.stopPropagation()}
            >
              <header className="droidex-fusion-modal-header">
                <div>
                  <p className="droidex-eyebrow">Renacimientos</p>
                  <h2 id="informacion-renacimiento-search-title">Buscar Droide</h2>
                </div>
                <button
                  type="button"
                  className="droidex-modal-close"
                  onClick={cerrarBusquedaDroide}
                  aria-label="Cerrar búsqueda"
                >
                  ×
                </button>
              </header>

              <form
                className="informacion-renacimiento-search-form"
                onSubmit={buscarDroideEnRenacimientos}
              >
                <ComboboxFiltrable
                  id="informacion-renacimiento-search-name"
                  label="Nombre del droide"
                  value={criteriosBusquedaDroide.nombre}
                  options={droidesOpciones}
                  noOptionsText="No hay droides que coincidan."
                  onChange={(opcion) => {
                    setCriteriosBusquedaDroide((actual) => ({
                      ...actual,
                      nombre: opcion?.value || '',
                    }));
                    setResultadosBusquedaDroide(null);
                    setErrorBusquedaDroide('');
                  }}
                />
                <ComboboxFiltrable
                  id="informacion-renacimiento-search-material"
                  label="Material"
                  value={criteriosBusquedaDroide.material}
                  options={materialesOpciones}
                  noOptionsText="No hay materiales que coincidan."
                  onChange={(opcion) => {
                    setCriteriosBusquedaDroide((actual) => ({
                      ...actual,
                      material: opcion?.value || '',
                    }));
                    setResultadosBusquedaDroide(null);
                    setErrorBusquedaDroide('');
                  }}
                />
                <button type="submit" className="informacion-fusion-add-button">
                  🔍 Buscar recetas
                </button>
              </form>

              {errorBusquedaDroide && (
                <div className="droidex-error" role="alert">{errorBusquedaDroide}</div>
              )}

              {resultadosBusquedaDroide !== null && (
                resultadosBusquedaDroide.length === 0 ? (
                  <div className="droidex-message">
                    No se encontraron renacimientos posteriores al #{RENACIMIENTO_ACTUAL}
                    {' '}en el ciclo {CICLO_ACTUAL} que requieran este droide.
                  </div>
                ) : (
                  <div className="droidex-fusion-modal-recipes" aria-label="Renacimientos encontrados">
                    {resultadosBusquedaDroide.map((renacimiento) => (
                      <article
                        className="droidex-fusion-modal-entry"
                        key={renacimiento.id}
                      >
                        <h3>Renacimiento #{renacimiento.numeroOrden}</h3>
                        <div
                          className="droidex-fusion-modal-components"
                          aria-label={`Droides requeridos para el renacimiento ${renacimiento.numeroOrden}`}
                        >
                          {[1, 2, 3].map((numeroDroide) => {
                            const nombre = renacimiento[`droide${numeroDroide}`];
                            return (
                              <Fragment key={`${renacimiento.id}-${numeroDroide}`}>
                                {numeroDroide > 1 && (
                                  <span className="droidex-fusion-modal-plus" aria-hidden="true">+</span>
                                )}
                                <ImagenDroideBusqueda
                                  numero={numeroDroide}
                                  nombre={nombre}
                                  droide={droidesPorNombre.get(normalizarNombre(nombre))}
                                />
                              </Fragment>
                            );
                          })}
                        </div>
                      </article>
                    ))}
                  </div>
                )
              )}
            </section>
          </div>
        )}

        {modalAbierto && (
          <div
            className="droidex-modal-overlay"
            onClick={cerrarFormulario}
          >
            <form
              className="droidex-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="informacion-fusion-modal-title"
              onSubmit={guardarRegistro}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="droidex-modal-header">
                <div>
                  <p className="droidex-eyebrow">Droid Tycoon</p>
                  <h2 id="informacion-fusion-modal-title">
                    {registroEditando ? 'Editar' : 'Agregar'}{' '}
                    {tipoRegistro === 'recetas'
                      ? 'receta de fusión'
                      : tipoRegistro === 'renacimientos'
                        ? 'receta de renacimiento'
                        : tipoRegistro === 'ventajas'
                          ? 'ventaja de droide'
                          : 'regla de fusión'}
                  </h2>
                </div>
                <button
                  type="button"
                  className="droidex-modal-close"
                  onClick={cerrarFormulario}
                  disabled={guardando}
                  aria-label="Cerrar formulario"
                >
                  ×
                </button>
              </div>

              <label>
                Número de orden
                <input
                  type="number"
                  name="numeroOrden"
                  min="0"
                  step="1"
                  value={nuevoRegistro.numeroOrden || ''}
                  onChange={manejarCambioFormulario}
                  required
                />
              </label>

              {tipoRegistro === 'renacimientos' && (
                <label>
                  Ciclo
                  <input
                    type="number"
                    name="ciclo"
                    min="0"
                    step="1"
                    value={nuevoRegistro.ciclo || ''}
                    onChange={manejarCambioFormulario}
                    required
                  />
                </label>
              )}

              {tipoRegistro === 'recetas' ? (
                <>
                  {[
                    ['droide1', 'Droide 1'],
                    ['droide2', 'Droide 2'],
                    ['droide3', 'Droide 3'],
                    ['droideResultante', 'Droide resultante'],
                  ].map(([campo, etiqueta]) => (
                    <ComboboxFiltrable
                      key={campo}
                      id={`informacion-fusion-${campo}`}
                      label={etiqueta}
                      value={nuevoRegistro[campo] || ''}
                      options={droidesOpciones}
                      noOptionsText="No hay droides que coincidan."
                      onChange={(opcion) => {
                        const droide = opcion?.item;
                        setNuevoRegistro((actual) => ({
                          ...actual,
                          [campo]: droide?.nombre || '',
                          ...(campo === 'droideResultante'
                            ? { rarezaResultante: droide?.rareza || '' }
                            : {}),
                        }));
                      }}
                    />
                  ))}
                  <label>
                    Rareza resultante
                    <input
                      type="text"
                      name="rarezaResultante"
                      value={nuevoRegistro.rarezaResultante || ''}
                      readOnly
                    />
                  </label>
                </>
              ) : tipoRegistro === 'renacimientos' ? (
                <>
                  <div className="informacion-renacimiento-credit-inputs">
                    <label className="informacion-renacimiento-credit-field">
                      Cantidad de créditos
                      <input
                        type="text"
                        name="cantidadCreditosValor"
                        inputMode="decimal"
                        maxLength="50"
                        value={nuevoRegistro.cantidadCreditosValor || ''}
                        onChange={manejarCambioFormulario}
                        required
                      />
                    </label>
                    <label className="informacion-renacimiento-credit-field">
                      Unidad
                      <select
                        name="cantidadCreditosUnidad"
                        value={nuevoRegistro.cantidadCreditosUnidad || ''}
                        onChange={manejarCambioFormulario}
                      >
                        <option value="">Sin sufijo</option>
                        {UNIDADES_CREDITOS.map((unidad) => (
                          <option key={unidad} value={unidad}>{unidad}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="informacion-renacimiento-form-droides">
                    {[1, 2, 3].map((numeroDroide) => {
                      const campoDroide = `droide${numeroDroide}`;
                      const campoMaterial = `material${numeroDroide}`;
                      const campoVendible = `sePuedeVenderDroide${numeroDroide}`;
                      return (
                        <fieldset className="informacion-renacimiento-form-droide" key={numeroDroide}>
                          <legend>Droide {numeroDroide}</legend>
                          <ComboboxFiltrable
                            id={`informacion-renacimiento-${campoDroide}`}
                            label="Nombre"
                            value={nuevoRegistro[campoDroide] || ''}
                            options={obtenerOpcionesDroides(nuevoRegistro[campoDroide])}
                            noOptionsText="No hay droides que coincidan."
                            onChange={(opcion) => setNuevoRegistro((actual) => ({
                              ...actual,
                              [campoDroide]: opcion?.value || '',
                            }))}
                          />
                          <ComboboxFiltrable
                            id={`informacion-renacimiento-${campoMaterial}`}
                            label="Material"
                            value={nuevoRegistro[campoMaterial] || ''}
                            options={obtenerOpcionesMateriales(nuevoRegistro[campoMaterial])}
                            noOptionsText="No hay materiales que coincidan."
                            onChange={(opcion) => setNuevoRegistro((actual) => ({
                              ...actual,
                              [campoMaterial]: opcion?.value || '',
                            }))}
                          />
                          <label className="droidex-checkbox">
                            <input
                              type="checkbox"
                              name={campoVendible}
                              checked={Boolean(nuevoRegistro[campoVendible])}
                              onChange={manejarCambioCheckbox}
                            />
                            Se puede vender
                          </label>
                        </fieldset>
                      );
                    })}
                  </div>
                  {[
                    ['cantidadCristalesNovaRenacimiento', 'Cristales Nova de Renacimiento'],
                    ['cantidadCristalesNovaSuperRenacimiento', 'Cristales Nova de Super Renacimiento'],
                    ['cantidadAumentadaCreditos', 'Aumento de créditos'],
                    ['cantidadAumentadaXP', 'Aumento de XP'],
                  ].map(([campo, etiqueta]) => (
                    <label key={campo}>
                      {etiqueta}
                      <input
                        type="number"
                        name={campo}
                        min="0"
                        step="1"
                        value={nuevoRegistro[campo] || ''}
                        onChange={manejarCambioFormulario}
                        required
                      />
                    </label>
                  ))}
                </>
              ) : tipoRegistro === 'ventajas' ? (
                <>
                  <label>
                    Nombre de la ventaja
                    <input
                      type="text"
                      name="nombreVentaja"
                      maxLength="50"
                      value={nuevoRegistro.nombreVentaja || ''}
                      onChange={manejarCambioFormulario}
                      required
                    />
                  </label>
                  <ComboboxFiltrable
                    id="informacion-ventaja-droide"
                    label="Nombre del droide"
                    value={nuevoRegistro.nombreDroide || ''}
                    options={droidesOpciones}
                    noOptionsText="No hay droides que coincidan."
                    onChange={(opcion) => setNuevoRegistro((actual) => ({
                      ...actual,
                      nombreDroide: opcion?.value || '',
                    }))}
                  />
                  <label>
                    Rareza
                    <select
                      name="rareza"
                      value={nuevoRegistro.rareza || 'Normal'}
                      onChange={manejarCambioFormulario}
                      required
                    >
                      <option value="Normal">Normal</option>
                      <option value="Arcoiris">Arcoiris</option>
                      <option value="Icónicas">Icónicas</option>
                    </select>
                  </label>
                  <label>
                    Descripción
                    <textarea
                      name="descripcion"
                      value={nuevoRegistro.descripcion || ''}
                      onChange={manejarCambioFormulario}
                      maxLength="275"
                      rows="4"
                      required
                    />
                  </label>
                </>
              ) : (
                <label>
                  Descripción de la regla
                  <textarea
                    name="descripcion"
                    value={nuevoRegistro.descripcion || ''}
                    onChange={manejarCambioFormulario}
                    maxLength="350"
                    rows="5"
                    required
                  />
                </label>
              )}

              {errorFormulario && (
                <p className="droidex-form-error" role="alert">{errorFormulario}</p>
              )}

              <div className="droidex-modal-actions">
                <button
                  type="button"
                  className="droidex-cancel-button"
                  onClick={cerrarFormulario}
                  disabled={guardando}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="droidex-save-button"
                  disabled={guardando}
                >
                  {guardando ? 'Guardando...' : registroEditando ? 'Guardar cambios' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        )}

        {movimientoPendiente && (
          <div
            className="droidex-modal-overlay"
            onClick={cerrarMovimiento}
          >
            <form
              className="droidex-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="informacion-mover-modal-title"
              onSubmit={ejecutarMovimiento}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="droidex-modal-header">
                <div>
                  <p className="droidex-eyebrow">Droid Tycoon</p>
                  <h2 id="informacion-mover-modal-title">
                    {movimientoPendiente.direccion === 'arriba' ? '⬆️ Mover hacia arriba' : '⬇️ Mover hacia abajo'}
                  </h2>
                </div>
                <button
                  type="button"
                  className="droidex-modal-close"
                  onClick={cerrarMovimiento}
                  disabled={moviendo}
                  aria-label="Cerrar formulario"
                >
                  ×
                </button>
              </div>

              <p className="informacion-mover-summary">
                Registro seleccionado:{' '}
                <strong>
                  {movimientoPendiente.tipo === 'recetas'
                    ? movimientoPendiente.registro.droideResultante
                    : movimientoPendiente.tipo === 'renacimientos'
                      ? `Renacimiento del ciclo ${movimientoPendiente.registro.ciclo}`
                      : `Regla #${movimientoPendiente.registro.numeroOrden}`}
                </strong>
                {' '}(orden actual: {movimientoPendiente.registro.numeroOrden})
              </p>
              <label>
                ¿Cuántas posiciones deseas moverlo?
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={cantidadMovimiento}
                  onChange={(event) => setCantidadMovimiento(event.target.value)}
                  required
                />
              </label>

              {errorMovimiento && (
                <p className="droidex-form-error" role="alert">{errorMovimiento}</p>
              )}

              <div className="droidex-modal-actions">
                <button
                  type="button"
                  className="droidex-cancel-button"
                  onClick={cerrarMovimiento}
                  disabled={moviendo}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="droidex-save-button"
                  disabled={moviendo}
                >
                  {moviendo ? 'Moviendo...' : '🚀 Aplicar movimiento'}
                </button>
              </div>
            </form>
          </div>
        )}
        <ConfirmModal
          isOpen={Boolean(registroAEliminar)}
          onClose={() => setRegistroAEliminar(null)}
          title="🗑️ Confirmar eliminación"
          message={registroAEliminar?.tipo === 'recetas'
            ? `¿Eliminar la receta de "${registroAEliminar.droideResultante}"? Esta acción no se puede deshacer.`
            : registroAEliminar?.tipo === 'renacimientos'
              ? `¿Eliminar el renacimiento del ciclo ${registroAEliminar.ciclo}? Esta acción no se puede deshacer.`
              : `¿Eliminar la regla "${registroAEliminar?.descripcion ?? ''}"? Esta acción no se puede deshacer.`}
          type="warning"
          confirmText="Eliminar"
          onConfirm={eliminarRegistro}
          showCancelButton
        />
      </main>
    </div>
  );
}

export default InformacionDroidTycoon;
