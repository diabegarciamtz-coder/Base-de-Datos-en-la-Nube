import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { NotificationService } from '../services/notification.service';

/** Solo un administrador con sesión activa puede entrar al panel. */
export const adminGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const notifications = inject(NotificationService);

  await auth.listo();

  if (auth.isAuthenticated()) {
    return true;
  }

  notifications.info('Inicia sesión para continuar.');
  return router.createUrlTree(['/login'], {
    queryParams: { returnUrl: state.url },
  });
};

/** Si ya hay sesión, evita volver al login. */
export const loginGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  await auth.listo();

  return auth.isAuthenticated() ? router.createUrlTree([auth.redirectPath]) : true;
};
