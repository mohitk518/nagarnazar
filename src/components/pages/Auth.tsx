import { useUiText } from "@/hooks/useUiText";
import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Mail, Lock, User, Eye, EyeOff, ArrowRight, MapPin } from "lucide-react";
import { useNavigate, Link } from "@/lib/router-compat";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";

const Auth = () => {
  const tx = useUiText();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  // Redirect authenticated users away from auth page
  useEffect(() => {
    if (!authLoading && user) {
      navigate("/", { replace: true });
    }
  }, [user, authLoading, navigate]);
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [homeCity, setHomeCity] = useState<string>("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const { t, language } = useLanguage();

  const NETWORK_ERROR_REGEX = /(failed to fetch|networkerror|load failed)/i;
  const EMAIL_NOT_CONFIRMED_REGEX = /email not confirmed/i;

  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  const runWithRetry = async <T,>(operation: () => Promise<T>, retries = 2): Promise<T> => {
    let attempt = 0;

    while (true) {
      try {
        return await operation();
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const shouldRetry = NETWORK_ERROR_REGEX.test(message) && attempt < retries;

        if (!shouldRetry) {
          throw error;
        }

        attempt += 1;
        await wait(500 * attempt);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      if (isLogin) {
        const { error } = await runWithRetry(() => supabase.auth.signInWithPassword({ email, password }));
        if (error) throw error;
        navigate("/");
      } else {
        const { error } = await runWithRetry(() =>
          supabase.auth.signUp({
            email,
            password,
            options: {
              emailRedirectTo: window.location.origin,
              data: { full_name: fullName, home_city: homeCity.trim() },
            },
          }),
        );

        if (error) throw error;
        setMessage(t("auth.checkEmail"));
      }
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "An error occurred";

      if (NETWORK_ERROR_REGEX.test(errorMessage)) {
        setError(tx("Network issue detected. Please check your connection and try again in a few seconds."));
      } else {
        setError(errorMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (!email.trim()) {
      setError(tx("Please enter your email first."));
      return;
    }

    setError("");
    setMessage("");
    setResendLoading(true);

    try {
      const { error } = await runWithRetry(() =>
        supabase.auth.resend({
          type: "signup",
          email,
          options: { emailRedirectTo: window.location.origin },
        }),
      );

      if (error) throw error;
      setMessage(tx("Confirmation email sent. Please check your inbox."));
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Unable to resend confirmation email";
      setError(errorMessage);
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <Layout>
      <div className="container py-12 md:py-20 flex justify-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <div className="text-center mb-8">
            <h1 className="font-display text-3xl font-bold text-foreground">
              {isLogin ? t("auth.welcomeBack") : t("auth.createAccount")}
            </h1>
            <p className="text-muted-foreground mt-2">
              {isLogin ? t("auth.signInDesc") : t("auth.joinCommunity")}
            </p>
          </div>

          <div className="bg-card rounded-xl border border-border p-6 shadow-card">
            {error && (
              <div role="alert" aria-live="assertive" className="mb-4 p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-sm">
                {error}
              </div>
            )}
            {isLogin && error && EMAIL_NOT_CONFIRMED_REGEX.test(error) && (
              <button
                type="button"
                onClick={handleResendConfirmation}
                disabled={resendLoading}
                className="mb-4 w-full py-2.5 rounded-lg border border-primary/30 bg-primary/10 text-primary text-sm font-semibold hover:bg-primary/20 transition-colors disabled:opacity-60"
              >
                {resendLoading ? tx("Sending...") : tx("Resend confirmation email")}
              </button>
            )}
            {message && (
              <div role="status" aria-live="polite" className="mb-4 p-3 rounded-lg bg-success/10 border border-success/30 text-success text-sm">
                {message}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" aria-label={isLogin ? t("auth.signIn") : t("auth.createAccountBtn")} noValidate>
              {!isLogin && (
                <div>
                  <label htmlFor="auth-fullname" className="block text-sm font-medium text-foreground mb-1.5">{t("auth.fullName")}</label>
                  <div className="relative">
                    <User aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input
                      id="auth-fullname"
                      name="fullName"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={t("auth.fullNamePlaceholder")}
                      className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-input bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      required
                    />
                  </div>
                </div>
              )}
              {!isLogin && (
                <div>
                  <label htmlFor="auth-city" className="block text-sm font-medium text-foreground mb-1.5">{tx("City")}</label>
                  <div className="relative">
                    <MapPin aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                    <input
                      id="auth-city"
                      name="city"
                      type="text"
                      autoComplete="address-level2"
                      value={homeCity}
                      onChange={(e) => setHomeCity(e.target.value)}
                      placeholder={tx("e.g. Mumbai")}
                      maxLength={100}
                      aria-describedby="auth-city-help"
                      className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-input bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      required
                    />
                  </div>
                  <p id="auth-city-help" className="text-xs text-muted-foreground mt-1">{tx("We'll tag your complaints with this city.")}</p>
                </div>
              )}
              <div>
                <label htmlFor="auth-email" className="block text-sm font-medium text-foreground mb-1.5">{t("auth.email")}</label>
                <div className="relative">
                  <Mail aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={tx("Enter your email")}
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-input bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    required
                  />
                </div>
              </div>
              <div>
                <label htmlFor="auth-password" className="block text-sm font-medium text-foreground mb-1.5">{t("auth.password")}</label>
                <div className="relative">
                  <Lock aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    id="auth-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={isLogin ? "current-password" : "new-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-input bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? tx("Hide password") : tx("Show password")}
                    aria-pressed={showPassword}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                  >
                    {showPassword ? <EyeOff aria-hidden="true" className="w-4 h-4" /> : <Eye aria-hidden="true" className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {isLogin && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={async () => {
                      if (!email.trim()) {
                        setError(tx("Please enter your email first."));
                        return;
                      }
                      setError("");
                      setMessage("");
                      setLoading(true);
                      try {
                        const { error } = await supabase.auth.resetPasswordForEmail(email, {
                          redirectTo: `${window.location.origin}/reset-password`,
                        });
                        if (error) throw error;
                        setMessage(tx("Password reset link sent! Check your inbox."));
                      } catch (err: unknown) {
                        setError(err instanceof Error ? err.message : "Failed to send reset email.");
                      } finally {
                        setLoading(false);
                      }
                    }}
                    className="text-xs text-primary hover:underline"
                  >
                    {tx(" Forgot password? ")}</button>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-12 py-3 rounded-full gradient-accent font-bold flex items-center justify-center gap-2 shadow-elevated disabled:opacity-50 transition-transform hover:scale-[1.02] active:scale-[0.98]"
              >
                {loading ? t("auth.pleaseWait") : isLogin ? t("auth.signIn") : t("auth.createAccountBtn")}
                <ArrowRight className="w-4 h-4" />
              </button>
              {!isLogin && (
                <p className="text-center text-xs text-muted-foreground">
                  {language === "hi" ? "खाता बनाकर आप हमारी " : "By creating an account you agree to our "}
                  <Link to="/privacy" className="font-semibold text-primary underline">
                    {language === "hi" ? "गोपनीयता नीति" : "privacy notice"}
                  </Link>
                  {language === "hi" ? " से सहमत हैं।" : "."}
                </p>
              )}
            </form>

            

            <div className="mt-5 text-center">
              <button
                onClick={() => { setIsLogin(!isLogin); setError(""); setMessage(""); }}
                className="text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                {isLogin ? t("auth.noAccount") : t("auth.hasAccount")}
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </Layout>
  );
};

export default Auth;
