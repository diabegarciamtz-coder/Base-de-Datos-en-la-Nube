import { CanDeactivateFn } from '@angular/router';
import { EvaluacionPageComponent } from './evaluacion-page.component';

export const evaluacionDeactivateGuard: CanDeactivateFn<EvaluacionPageComponent> = (component) => {
  return component.puedeSalir();
};
