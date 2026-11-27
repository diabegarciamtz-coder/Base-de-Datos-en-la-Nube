import { SelectOption, TableColumn } from '../../core/models/api.models';
import { Role } from '../../core/models/domain.models';

export type SeccionCatalogos =
  | 'profesores'
  | 'materias'
  | 'grupos'
  | 'alumnos'
  | 'cuentas'
  | 'inscripciones'
  | 'imparticiones'
  | 'importacion';

export type SeccionListado = Exclude<SeccionCatalogos, 'inscripciones' | 'importacion'>;

export type TipoCatalogo = Extract<SeccionListado, 'profesores' | 'materias' | 'grupos' | 'alumnos'>;

export type FilaCatalogo = Record<string, unknown>;

export interface AccionTabla {
  action: string;
  label: string;
  visible?: (fila: FilaCatalogo) => boolean;
  danger?: boolean;
}

export interface ConfiguracionListado {
  titulo: string;
  descripcion: string;
  columnas: TableColumn[];
  ordenInicial: string;
  buscador: string;
}

export interface ResultadoCatalogo {
  id?: number;
  clave: string;
  nombre: string;
  apellidos: string;
  activo: boolean;
}

export interface DatosDialogoCatalogo {
  tipo: TipoCatalogo;
  entidad?: {
    id: number;
    clave: string;
    nombre: string;
    apellidos?: string;
    activo: boolean;
  };
}

export interface DatosDialogoCuenta {
  profesores: SelectOption[];
  alumnos: SelectOption[];
  rol?: Role;
  personaId?: number;
}

export interface DatosDialogoImparticion {
  grupos: SelectOption[];
  profesores: SelectOption[];
  materias: SelectOption[];
}

export interface DatosConfirmacion {
  titulo: string;
  mensaje: string;
  advertencia?: string;
  etiquetaConfirmar: string;
  peligro?: boolean;
}
