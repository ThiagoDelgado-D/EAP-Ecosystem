import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { provideRouter, UrlTree } from '@angular/router';
import { ApiError, NETWORK_ERROR, type ApiErrorName } from '@core/errors/api-error';
import { apiErrorInterceptor } from '@core/errors/api-error.interceptor';
import { messageFor } from '@core/errors/error-messages';
import { ToastService } from '@core/toast/toast.service';
import { AuthStore } from '@features/auth/application/auth.store';
import {
  REFRESH_URL,
  refreshResponseFor,
} from '@features/auth/infrastructure/mocks/refresh-response.fixture';
import { learner } from '@features/recommendation/application/mocks/learner.fixture';
import { HostShell } from '@core/host/host-shell';
import {
  authGuard,
  MAX_REFRESH_RETRY_AFTER_MS,
  onboardingGuard,
  REFRESH_RETRY_DELAYS_MS,
} from './auth.guard';

const REDIRECT_URLS = {
  signIn: '/auth/sign-in',
  onboarding: '/onboarding',
} as const;
const SESSION_REJECTED_RESPONSE = { status: 401, statusText: 'Unauthorized' };
const REJECTED_REFRESH_ERROR = 'INVALID_OR_EXPIRED_CODE_ERROR' satisfies ApiErrorName;
const RATE_LIMITED_ERROR = 'TOO_MANY_REQUESTS_ERROR' satisfies ApiErrorName;
const SESSION_REJECTED_ERROR = 'UNAUTHORIZED_ERROR' satisfies ApiErrorName;
const RATE_LIMITED_RESPONSE = { status: 429, statusText: 'Too Many Requests' };
const [FIRST_RETRY_DELAY_MS, SECOND_RETRY_DELAY_MS] = REFRESH_RETRY_DELAYS_MS;

const host = { getLaunchState: vi.fn() };

const rejectRefresh = (refresh: TestRequest) =>
  refresh.flush({ error: SESSION_REJECTED_ERROR }, SESSION_REJECTED_RESPONSE);

describe('authGuard', () => {
  let httpController: HttpTestingController;
  let authStore: AuthStore;
  let toast: ToastService;

  beforeEach(() => {
    vi.useFakeTimers();
    host.getLaunchState.mockResolvedValue({ step: 'ready' });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([apiErrorInterceptor])),
        provideHttpClientTesting(),
        { provide: HostShell, useValue: host },
      ],
    });
    httpController = TestBed.inject(HttpTestingController);
    authStore = TestBed.inject(AuthStore);
    toast = TestBed.inject(ToastService);
  });

  afterEach(() => {
    httpController.verify();
    vi.useRealTimers();
  });

  const runGuard = (guard = authGuard) =>
    TestBed.runInInjectionContext(() => guard({} as never, {} as never)) as Promise<
      boolean | UrlTree
    >;

  const nextRefresh = (): Promise<TestRequest> =>
    vi.waitFor(() => httpController.expectOne(REFRESH_URL));

  const failWithNetworkError = async () => (await nextRefresh()).error(new ProgressEvent('error'));

  const urlOf = (result: boolean | UrlTree) =>
    result instanceof UrlTree ? result.toString() : null;

  test('lets a learner with an access token through without refreshing', async () => {
    authStore.setSession(learner('Ada'), crypto.randomUUID());

    expect(await runGuard()).toBe(true);
    httpController.expectNone(REFRESH_URL);
  });

  test('restores the session from the refresh cookie', async () => {
    const refreshedSession = refreshResponseFor('Ada');
    const guard = runGuard();

    (await nextRefresh()).flush(refreshedSession);

    expect(await guard).toBe(true);
    expect(authStore.accessToken()).toBe(refreshedSession.accessToken);
  });

  test('sends the learner to sign in without retrying when the refresh is rejected', async () => {
    const guard = runGuard();

    (await nextRefresh()).flush(
      { error: REJECTED_REFRESH_ERROR },
      { status: 400, statusText: 'Bad Request' },
    );

    expect(urlOf(await guard)).toBe(REDIRECT_URLS.signIn);
    httpController.expectNone(REFRESH_URL);
    expect(toast.toasts()).toEqual([]);
  });

  test('retries a refresh that failed for a transient reason', async () => {
    const refreshedSession = refreshResponseFor('Ada');
    const guard = runGuard();

    await failWithNetworkError();
    await vi.advanceTimersByTimeAsync(FIRST_RETRY_DELAY_MS);
    await failWithNetworkError();
    await vi.advanceTimersByTimeAsync(SECOND_RETRY_DELAY_MS);
    (await nextRefresh()).flush(refreshedSession);

    expect(await guard).toBe(true);
    expect(authStore.accessToken()).toBe(refreshedSession.accessToken);
  });

  test('sends the learner to sign in with the error once the retries run out', async () => {
    const guard = runGuard();

    await failWithNetworkError();
    await vi.advanceTimersByTimeAsync(FIRST_RETRY_DELAY_MS);
    await failWithNetworkError();
    await vi.advanceTimersByTimeAsync(SECOND_RETRY_DELAY_MS);
    await failWithNetworkError();

    expect(urlOf(await guard)).toBe(REDIRECT_URLS.signIn);
    expect(toast.toasts().map((t) => t.message)).toEqual([
      messageFor(new ApiError(NETWORK_ERROR, 0, undefined)),
    ]);
  });

  test('waits the time a rate-limited refresh asks for, up to a cap', async () => {
    const retryAfterSeconds = MAX_REFRESH_RETRY_AFTER_MS / 1000 + 60;
    const guard = runGuard();

    (await nextRefresh()).flush(
      { error: RATE_LIMITED_ERROR, retryAfterSeconds },
      RATE_LIMITED_RESPONSE,
    );
    await vi.advanceTimersByTimeAsync(MAX_REFRESH_RETRY_AFTER_MS - 1);
    httpController.expectNone(REFRESH_URL);
    await vi.advanceTimersByTimeAsync(1);
    (await nextRefresh()).flush(refreshResponseFor('Ada'));

    expect(await guard).toBe(true);
  });

  test('sends a first launch on the desktop to the onboarding instead of sign in', async () => {
    host.getLaunchState.mockResolvedValue({ step: 'profile-needed' });
    const guard = runGuard();

    rejectRefresh(await nextRefresh());

    expect(urlOf(await guard)).toBe(REDIRECT_URLS.onboarding);
  });

  describe('onboardingGuard', () => {
    test('lets a learner with a session into the onboarding', async () => {
      authStore.setSession(learner('Ada'), crypto.randomUUID());

      expect(await runGuard(onboardingGuard)).toBe(true);
    });

    test('lets a first launch on the desktop into the onboarding without a session', async () => {
      host.getLaunchState.mockResolvedValue({ step: 'profile-needed' });
      const guard = runGuard(onboardingGuard);

      rejectRefresh(await nextRefresh());

      expect(await guard).toBe(true);
    });

    test('sends someone without a session to sign in when no profile is needed', async () => {
      const guard = runGuard(onboardingGuard);

      rejectRefresh(await nextRefresh());

      expect(urlOf(await guard)).toBe(REDIRECT_URLS.signIn);
    });
  });
});
