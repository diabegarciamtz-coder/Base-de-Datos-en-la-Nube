import { Routes } from '@angular/router';
import { CatalogosPageComponent } from './catalogos-page.component';
import { GrupoDetalleComponent } from './grupo-detalle.component';

export const CATALOGOS_ROUTES: Routes = [
  { path: '', component: CatalogosPageComponent, title: 'Catálogos' },
  { path: 'grupos/:id', component: GrupoDetalleComponent, title: 'Detalle del grupo' },
];
