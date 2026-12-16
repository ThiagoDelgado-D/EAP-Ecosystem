import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { type AnyApiError, isApiError } from '@core/errors/api-error';
import { messageFor } from '@core/errors/error-messages';
import { HostShell } from '@core/host/host-shell';
import { ToastService } from '@core/toast/toast.service';
import { AuthStore } from '@features/auth/application/auth.store';
import {
  AuthHttpService,
  isSessionRejected,
  type VerifySignInResult,
} from '@features/auth/infrastructure/auth-http.service';

export const REFRESH_RETRY_DELAYS_MS: readonly number[] = [1000, 2000];
export const MAX_REFRESH_RETRY_AFTER_MS = 5000;

const REDIRECTS = {
  signIn: '/auth/sign-in',
  onboarding: '/onboarding',
} as const;

async function restoreSession(): Promise<boolean> {
  const store = inject(AuthStore);
  const authHttp = inject(AuthHttpService);
  const toast = inject(ToastService);

  if (store.isAuthenticated()) return true;

  try {
    const result = await refreshRetryingTransientFailures(authHttp);
    store.setSession(result.user, result.accessToken);
    return true;
  } catch (refreshError) {
    if (isApiError(refreshError) && !isSessionRejected(refreshError)) {
      toast.show(messageFor(refreshError), 'error');
    }
    return false;
  }
}

async function profileNeeded(host: HostShell): Promise<boolean> {
  const launchState = await host.getLaunchState();
  return launchState.step === 'profile-needed';
}

export const authGuard: CanActivateFn = async () => {
  const router = inject(Router);
  const host = inject(HostShell);

  if (await restoreSession()) return true;
  if (await profileNeeded(host)) return router.createUrlTree([REDIRECTS.onboarding]);
  return router.createUrlTree([REDIRECTS.signIn]);
};

export const onboardingGuard: CanActivateFn = async () => {
  const router = inject(Router);
  const host = inject(HostShell);

  if (await restoreSession()) return true;
  if (await profileNeeded(host)) return true;
  return router.createUrlTree([REDIRECTS.signIn]);
};

async function refreshRetryingTransientFailures(
  authHttp: AuthHttpService,
  retryDelaysMs: readonly number[] = REFRESH_RETRY_DELAYS_MS,
): Promise<VerifySignInResult> {
  try {
    return await authHttp.refresh();
  } catch (refreshError) {
    const [delayMs, ...laterDelaysMs] = retryDelaysMs;
    if (delayMs === undefined || isSessionRejected(refreshError)) throw refreshError;
    await wait(retryDelayMs(refreshError, delayMs));
    return refreshRetryingTransientFailures(authHttp, laterDelaysMs);
  }
}

function retryDelayMs(refreshError: unknown, backoffMs: number): number {
  if (!isApiError(refreshError) || !isRateLimited(refreshError)) return backoffMs;
  const retryAfterSeconds = refreshError.context?.retryAfterSeconds;
  if (!retryAfterSeconds) return backoffMs;
  return Math.min(retryAfterSeconds * 1000, MAX_REFRESH_RETRY_AFTER_MS);
}

function isRateLimited(
  error: AnyApiError,
): error is Extract<AnyApiError, { name: 'TOO_MANY_REQUESTS_ERROR' }> {
  return error.name === 'TOO_MANY_REQUESTS_ERROR';
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
