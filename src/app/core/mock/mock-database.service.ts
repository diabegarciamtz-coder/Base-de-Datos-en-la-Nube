import { Injectable } from '@angular/core';
import {
  Alumno,
  BitacoraEntrada,
  Cuestionario,
  Cuenta,
  Grupo,
  Imparticion,
  Inscripcion,
  Materia,
  Profesor,
  Sesion,
} from '../models/domain.models';

@Injectable({ providedIn: 'root' })
export class MockDatabase {
  profesores: Profesor[] = [];
  materias: Materia[] = [];
  grupos: Grupo[] = [];
  alumnos: Alumno[] = [];
  cuentas: Cuenta[] = [];
  inscripciones: Inscripcion[] = [];
  imparticiones: Imparticion[] = [];
  cuestionarios: Cuestionario[] = [];
  sesiones: Sesion[] = [];
  bitacora: BitacoraEntrada[] = [];

  private secuencia = 1;

  siguienteId(): number {
    return this.secuencia++;
  }
}
