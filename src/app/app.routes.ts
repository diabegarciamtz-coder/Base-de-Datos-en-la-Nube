import { Routes } from '@angular/router';
import { MainLayoutComponent } from './shared/layout/main-layout.component';
import { ForbiddenComponent } from './features/pages/forbidden.component';
import { NotFoundComponent } from './features/pages/not-found.component';
import { ErrorPageComponent } from './features/pages/error-page.component';
import { EvaluacionPageComponent } from './features/evaluacion/evaluacion-page.component';
import { evaluacionDeactivateGuard } from './features/evaluacion/evaluacion-deactivate.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'app/resultados' },

  // Acceso anónimo del alumno: únicamente con la clave de su grupo.
  {
    path: 'evaluacion',
    component: EvaluacionPageComponent,
    canDeactivate: [evaluacionDeactivateGuard],
    title: 'Evaluación docente',
  },

  { path: '403', component: ForbiddenComponent, title: 'Acceso denegado' },
  { path: '404', component: NotFoundComponent, title: 'Página no encontrada' },
  { path: 'error', component: ErrorPageComponent, title: 'Error del sistema' },

  // Panel administrativo abierto (sin autenticación).
  {
    path: 'app',
    component: MainLayoutComponent,
    children: [
      {
        path: 'catalogos',
        loadChildren: () =>
          import('./features/catalogos/catalogos.routes').then((m) => m.CATALOGOS_ROUTES),
      },
      {
        path: 'cuestionarios',
        loadChildren: () =>
          import('./features/cuestionarios/cuestionarios.routes').then((m) => m.CUESTIONARIOS_ROUTES),
      },
      {
        path: 'sesiones',
        loadChildren: () =>
          import('./features/sesiones/sesiones.routes').then((m) => m.SESIONES_ROUTES),
      },
      {
        path: 'resultados',
        loadComponent: () =>
          import('./features/reportes/reportes-page.component').then((m) => m.ReportesPageComponent),
        title: 'Resultados por profesor',
      },
      { path: '', pathMatch: 'full', redirectTo: 'resultados' },
    ],
  },

  { path: '**', redirectTo: '404' },
];
