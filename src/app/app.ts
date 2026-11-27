import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastContainerComponent } from './shared/components/toast-container.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastContainerComponent],
  template: `
    <a class="skip-link" href="#contenido-principal">Saltar al contenido</a>
    <router-outlet />
    <app-toast-container />
  `,
})
export class App {}
