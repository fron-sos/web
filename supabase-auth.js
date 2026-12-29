(() => {
    const authLink = document.getElementById("auth-link");
    const authDialog = document.getElementById("auth-dialog");
    const authForm = document.getElementById("auth-form");
    const authTitle = document.getElementById("auth-title");
    const authFeedback = document.getElementById("auth-feedback");
    const authState = document.getElementById("auth-state");
    const authSubmit = document.getElementById("auth-submit");
    const authToggleMode = document.getElementById("auth-toggle-mode");
    const authPassword = document.getElementById("auth-password");
    let supabaseClient = null;
    let currentSession = null;
    let authMode = "signin";

    function showFeedback(message, isError) {
        authFeedback.textContent = message;
        authFeedback.dataset.error = isError ? "true" : "false";
        authFeedback.hidden = false;
    }

    function showState(message, isError) {
        authState.textContent = message;
        authState.dataset.error = isError ? "true" : "false";
        authState.hidden = false;
    }

    function setAuthMode(mode) {
        authMode = mode;
        const signingUp = mode === "signup";
        authTitle.textContent = signingUp ? "Create your account" : "Sign in";
        authSubmit.textContent = signingUp ? "Create account" : "Sign in";
        authToggleMode.textContent = signingUp ? "I already have an account" : "Create an account";
        authPassword.autocomplete = signingUp ? "new-password" : "current-password";
        authFeedback.hidden = true;
    }

    function setSession(session) {
        currentSession = session;
        authLink.textContent = session ? "Sign out" : "Sign in";
        if (session && session.user && session.user.email) {
            showState(`Signed in as ${session.user.email}`, false);
            return;
        }
        authState.hidden = true;
        authState.textContent = "";
    }

    function openDialog() {
        setAuthMode("signin");
        if (!authDialog.open) {
            authDialog.showModal();
        }
    }

    document.getElementById("auth-close").addEventListener("click", () => authDialog.close());

    authToggleMode.addEventListener("click", () => {
        setAuthMode(authMode === "signin" ? "signup" : "signin");
    });

    authLink.addEventListener("click", async event => {
        event.preventDefault();
        if (!supabaseClient) {
            openDialog();
            showFeedback("Supabase could not connect. Check the internet connection and project configuration.", true);
            return;
        }

        if (!currentSession) {
            openDialog();
            return;
        }

        try {
            const { error } = await supabaseClient.auth.signOut();
            if (error) {
                throw error;
            }
            showState("You have signed out.", false);
        } catch (error) {
            showState(`Could not sign out: ${error.message}`, true);
        }
    });

    authForm.addEventListener("submit", async event => {
        event.preventDefault();
        if (!supabaseClient) {
            showFeedback("Supabase is not connected. Check the project configuration.", true);
            return;
        }

        authSubmit.disabled = true;
        authFeedback.hidden = true;
        const formData = new FormData(authForm);
        const email = String(formData.get("email") || "").trim();
        const password = String(formData.get("password") || "");

        try {
            if (authMode === "signup") {
                const { data, error } = await supabaseClient.auth.signUp({ email, password });
                if (error) {
                    throw error;
                }
                if (!data.session) {
                    showFeedback("Account created. Check your email to confirm it, then sign in.", false);
                    return;
                }
                setSession(data.session);
                authDialog.close();
                return;
            }

            const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
            if (error) {
                throw error;
            }
            setSession(data.session);
            authDialog.close();
        } catch (error) {
            showFeedback(error.message || "Authentication failed. Please try again.", true);
        } finally {
            authSubmit.disabled = false;
        }
    });

    async function initializeSupabase() {
        const config = window.CCSJDM_SUPABASE_CONFIG;
        if (!window.supabase || typeof window.supabase.createClient !== "function") {
            authLink.textContent = "Sign in";
            showState("The Supabase library did not load. Check your internet connection and reload.", true);
            return;
        }
        if (!config || !config.url || !config.publishableKey) {
            authLink.textContent = "Sign in";
            showState("Supabase project configuration is missing.", true);
            return;
        }

        supabaseClient = window.supabase.createClient(config.url, config.publishableKey);
        supabaseClient.auth.onAuthStateChange((_event, session) => {
            setSession(session);
        });

        const { data, error } = await supabaseClient.auth.getSession();
        if (error) {
            authLink.textContent = "Sign in";
            showState(`Could not restore your sign-in session: ${error.message}`, true);
            return;
        }
        setSession(data.session);
    }

    initializeSupabase().catch(error => {
        authLink.textContent = "Sign in";
        showState(`Could not connect to Supabase: ${error.message}`, true);
    });
})();
