import { Injectable } from '@angular/core';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_KEY } from '../../../environments/supabase.config';

@Injectable({ providedIn: 'root' })
export class SupabaseService {
  readonly client = createClient(SUPABASE_URL, SUPABASE_KEY);

  async getMaterias() {
    const { data, error } = await this.client.from('materia').select('*');
    if (error) throw error;
    return data;
  }

  async getProfesores() {
    const { data, error } = await this.client.from('profesor').select('*');
    if (error) throw error;
    return data;
  }
}