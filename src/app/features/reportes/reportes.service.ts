import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { REPORTES_API } from '../../core/api/api.tokens';
import {
  ComentarioAnonimo,
  ComparativoPunto,
  DetalleReporte,
  PromedioMateria,
  ReporteConfiguracion,
  ReporteFiltros,
} from '../../core/models/domain.models';
import { mezclarComentarios } from './comentarios.util';

@Injectable({ providedIn: 'root' })
export class ReportesService {
  private readonly api = inject(REPORTES_API);

  configuracion(): Observable<ReporteConfiguracion> {
    return this.api.configuracionReportes();
  }

  resumenProfesor(): Observable<PromedioMateria[]> {
    return this.api.resumenProfesor();
  }

  resumenGeneral(filtros?: ReporteFiltros): Observable<PromedioMateria[]> {
    return this.api.resumenGeneral(filtros);
  }

  detalle(sesionId: number): Observable<DetalleReporte> {
    return this.api.detalleReporte(sesionId);
  }

  comparativo(filtros?: ReporteFiltros): Observable<ComparativoPunto[]> {
    return this.api.comparativo(filtros);
  }

  comentarios(sesionId: number): Observable<ComentarioAnonimo[]> {
    return this.api.comentariosReporte(sesionId).pipe(map((items) => mezclarComentarios(items)));
  }
}
