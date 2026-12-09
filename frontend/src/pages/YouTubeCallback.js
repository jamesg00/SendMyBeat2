import { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { API } from '@/App';
import { toast } from 'sonner';
import { setAuthToken, takeReturnTo } from '@/lib/auth';
import { identify, track } from '@/lib/analytics';
// `tr` reads the active language at call time, so the effect below needs no extra dependency.
import { t as tr, useI18n } from '@/lib/i18n';

// The sign-in response has no "new account" flag, so an account made in the last few minutes
// counts as a sign-up.
const NEW_ACCOUNT_WINDOW_MS = 5 * 60 * 1000;
const isNewAccount = (user) => {
  const created = Date.parse(user?.created_at || '');
  return Number.isFinite(created) && Date.now() - created < NEW_ACCOUNT_WINDOW_MS;
};

// Google sends people back here for two things: linking YouTube to the account they're signed
// into, and "Continue with Google" sign-in. Sign-in states start with this prefix.
export const GOOGLE_SIGNIN_STATE_PREFIX = 'signin.';

const YouTubeCallback = ({ isAuthenticated, setIsAuthenticated }) => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t } = useI18n();
  const handled = useRef(false);
  const state = searchParams.get('state') || '';
  const isSignIn = state.startsWith(GOOGLE_SIGNIN_STATE_PREFIX);

  useEffect(() => {
    if (handled.current) return;  // a code works once; don't send it twice
    handled.current = true;
    const code = searchParams.get('code');
    const error = searchParams.get('error');

    const signIn = async () => {
      if (error || !code) {
        toast.error(tr('auth.googleCancelled'));
        navigate('/', { replace: true });
        return;
      }
      try {
        const response = await axios.post(`${API}/auth/google`, { code, state });
        setAuthToken(response.data.access_token);
        track(isNewAccount(response.data.user) ? 'signed_up' : 'logged_in', { method: 'google' });
        identify(response.data.user);
        setIsAuthenticated?.(true);
        toast.success(tr('auth.welcomeName', { name: response.data.user?.username || tr('auth.producerFallback') }));
        // Back to the page they signed in from (e.g. the free uploader), else the dashboard.
        navigate(takeReturnTo() || '/dashboard', { replace: true });
      } catch (err) {
        const detail = err.response?.data?.detail;
        toast.error(typeof detail === 'string' ? detail : tr('auth.googleFailed'));
        navigate('/', { replace: true });
      }
    };

    const connectYouTube = async () => {
      if (!isAuthenticated) {
        navigate('/', { replace: true });
        return;
      }
      if (error || !code) {
        toast.error(tr('auth.ytCancelled'));
        navigate(takeReturnTo() || '/dashboard');
        return;
      }
      try {
        const formData = new FormData();
        formData.append('code', code);
        // The one-time state from /youtube/auth-url; the server checks it was issued to you.
        formData.append('state', state);
        const response = await axios.post(`${API}/youtube/connect`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        toast.success(tr('auth.ytConnected', { email: response.data.email }));
      } catch (err) {
        // The server explains a fixable refusal, like an unticked upload permission.
        const detail = err?.response?.data?.detail;
        toast.error(typeof detail === 'string' && detail ? detail : tr('auth.ytFailed'));
      }
      navigate(takeReturnTo() || '/dashboard');
    };

    if (isSignIn) signIn();
    else connectYouTube();
  }, [searchParams, navigate, isAuthenticated, isSignIn, setIsAuthenticated, state]);

  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--c-bg)" }}>
      <div className="text-center">
        <div className="app-boot-bar mx-auto mb-4"><i /></div>
        <p className="smb-t2">{isSignIn ? t('auth.signingInGoogle') : t('auth.connectingYt')}</p>
      </div>
    </div>
  );
};

export default YouTubeCallback;
