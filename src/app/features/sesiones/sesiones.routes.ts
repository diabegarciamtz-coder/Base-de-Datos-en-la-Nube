import { Routes } from '@angular/router';
import { SesionDetailComponent } from './sesion-detail.component';
import { SesionFormComponent } from './sesion-form.component';
import { SesionLoteFormComponent } from './sesion-lote-form.component';
import { SesionListComponent } from './sesion-list.component';

export const SESIONES_ROUTES: Routes = [
  { path: '', component: SesionListComponent, title: 'Sesiones de evaluación' },
  { path: 'nueva', component: SesionFormComponent, title: 'Nueva sesión de evaluación' },
  { path: 'nueva-lote', component: SesionLoteFormComponent, title: 'Nueva sesión en lote' },
  { path: ':id', component: SesionDetailComponent, title: 'Detalle de sesión' },
];
