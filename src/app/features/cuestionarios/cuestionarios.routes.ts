import { Routes } from '@angular/router';
import { CuestionarioEditorComponent } from './cuestionario-editor.component';
import { CuestionarioListComponent } from './cuestionario-list.component';

export const CUESTIONARIOS_ROUTES: Routes = [
  { path: '', component: CuestionarioListComponent, title: 'Cuestionarios' },
  { path: 'nuevo', component: CuestionarioEditorComponent, title: 'Nuevo cuestionario' },
  { path: ':id/editar', component: CuestionarioEditorComponent, title: 'Editar cuestionario' },
];
