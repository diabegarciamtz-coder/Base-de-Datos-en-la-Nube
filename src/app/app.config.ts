import {
  ApplicationConfig,
  ErrorHandler,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { routes } from './app.routes';
import { MOCK_API_PROVIDERS } from './core/mock/mock-apis.service';
import { authInterceptor, errorInterceptor } from './core/http/interceptors';
import { GlobalErrorHandler } from './core/services/global-error-handler';
import { SessionTimeoutService } from './core/services/session-timeout.service';
import { CATALOGOS_API } from './core/api/api.tokens';
import { SupabaseCatalogosApi } from './core/supabase/supabase-catalogos-api.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
    ),
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
    ...MOCK_API_PROVIDERS,
    { provide: CATALOGOS_API, useClass: SupabaseCatalogosApi },
    { provide: ErrorHandler, useClass: GlobalErrorHandler },
    provideAppInitializer(() => {
      inject(SessionTimeoutService).start();
    }),
  ],
};
