import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/auth/auth.guard';
import { MainLayoutComponent } from './shared/layout/main-layout.component';
import { LoginComponent } from './features/login/login.component';
import { ForbiddenComponent } from './features/pages/forbidden.component';
import { NotFoundComponent } from './features/pages/not-found.component';
import { ErrorPageComponent } from './features/pages/error-page.component';
import { CambiarContrasenaComponent } from './features/login/cambiar-contrasena.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'login', component: LoginComponent, title: 'Iniciar sesión' },
  { path: '403', component: ForbiddenComponent, title: 'Acceso denegado' },
  { path: '404', component: NotFoundComponent, title: 'Página no encontrada' },
  { path: 'error', component: ErrorPageComponent, title: 'Error del sistema' },
  {
    path: 'encuesta',
    canActivate: [authGuard, roleGuard('ALUMNO')],
    loadComponent: () =>
      import('./features/encuesta-alumno/components/encuesta-form.component').then(
        (m) => m.EncuestaFormComponent,
      ),
    title: 'Evaluación docente',
  },
  {
    path: 'app',
    component: MainLayoutComponent,
    canActivate: [authGuard],
    children: [
      {
        path: 'catalogos',
        canActivate: [roleGuard('ADMIN')],
        loadChildren: () => import('./features/catalogos/catalogos.routes').then((m) => m.CATALOGOS_ROUTES),
      },
      {
        path: 'cuestionarios',
        canActivate: [roleGuard('ADMIN')],
        loadChildren: () => import('./features/cuestionarios/cuestionarios.routes').then((m) => m.CUESTIONARIOS_ROUTES),
      },
      {
        path: 'sesiones',
        canActivate: [roleGuard('ADMIN')],
        loadChildren: () => import('./features/sesiones/sesiones.routes').then((m) => m.SESIONES_ROUTES),
      },
      {
        path: 'mis-resultados',
        canActivate: [roleGuard('PROFESOR')],
        loadChildren: () => import('./features/reportes/reportes.routes').then((m) => m.REPORTES_ROUTES),
      },
      {
        path: 'resultados',
        canActivate: [roleGuard('ADMIN')],
        loadChildren: () => import('./features/reportes/reportes.routes').then((m) => m.REPORTES_ROUTES),
      },
      {
        path: 'cambiar-contrasena',
        component: CambiarContrasenaComponent,
        title: 'Cambiar contraseña',
      },
      { path: '', pathMatch: 'full', redirectTo: 'cambiar-contrasena' },
    ],
  },
  { path: '**', redirectTo: '404' },
];
