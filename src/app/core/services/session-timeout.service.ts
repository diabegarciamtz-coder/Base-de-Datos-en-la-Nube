import { inject, Injectable, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Subject, fromEvent, timer } from 'rxjs';
import { takeUntil, throttleTime } from 'rxjs/operators';
import { AuthService } from '../auth/auth.service';
import { NotificationService } from './notification.service';

const INACTIVITY_MS = 15 * 60 * 1000;
const CHECK_INTERVAL_MS = 30 * 1000;

@Injectable({ providedIn: 'root' })
export class SessionTimeoutService implements OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly destroy$ = new Subject<void>();
  private lastActivity = Date.now();
  private started = false;

  start(): void {
    if (this.started) {
      return;
    }
    this.started = true;
    fromEvent(document, 'click')
      .pipe(throttleTime(1000), takeUntil(this.destroy$))
      .subscribe(() => this.registerActivity());
    fromEvent(document, 'keydown')
      .pipe(throttleTime(1000), takeUntil(this.destroy$))
      .subscribe(() => this.registerActivity());
    timer(CHECK_INTERVAL_MS, CHECK_INTERVAL_MS)
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.check());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private registerActivity(): void {
    this.lastActivity = Date.now();
  }

  private check(): void {
    if (!this.auth.isAuthenticated()) {
      return;
    }
    if (this.auth.token === null || Date.now() - this.lastActivity >= INACTIVITY_MS) {
      const aviso = this.auth.hasRole('ALUMNO')
        ? 'Tu sesión terminó por inactividad. Tus avances se conservan en este dispositivo.'
        : 'Tu sesión terminó por inactividad.';
      this.auth.logout();
      this.notifications.warning(aviso);
      void this.router.navigate(['/login']);
    }
  }
}
