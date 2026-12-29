(() => {
    const authLink = document.getElementById("auth-link");
    const authGate = document.getElementById("auth-gate");
    const authGateStatus = document.getElementById("auth-gate-status");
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
        authTitle.textContent = signingUp ? "Create an account to continue" : "Sign in to continue";
        authSubmit.textContent = signingUp ? "Create account" : "Sign in";
        authToggleMode.textContent = signingUp ? "I already have an account" : "Create an account";
        authPassword.autocomplete = signingUp ? "new-password" : "current-password";
        authFeedback.hidden = true;
    }

    function setSiteLocked(isLocked) {
        document.body.classList.toggle("auth-locked", isLocked);
        document.querySelector(".navbar").inert = isLocked;
        document.querySelector(".container").inert = isLocked;
        document.querySelector(".footer").inert = isLocked;
        document.querySelector(".navbar").setAttribute("aria-hidden", String(isLocked));
        document.querySelector(".container").setAttribute("aria-hidden", String(isLocked));
        document.querySelector(".footer").setAttribute("aria-hidden", String(isLocked));
        authGate.hidden = !isLocked;
    }

    function setSession(session) {
        currentSession = session;
        authLink.textContent = session ? "Sign out" : "Sign in";
        if (session && session.user && session.user.email) {
            setSiteLocked(false);
            authForm.hidden = true;
            authGateStatus.hidden = true;
            showState(`Signed in as ${session.user.email}`, false);
            return;
        }
        setSiteLocked(true);
        authGateStatus.hidden = false;
        authGateStatus.textContent = "Sign in or create an account to continue to the website.";
        authForm.hidden = !supabaseClient;
        authState.hidden = true;
        authState.textContent = "";
    }

    function showAuthGateError(message) {
        authGateStatus.textContent = message;
        authGateStatus.hidden = false;
        authForm.hidden = true;
    }

    function focusAuthForm() {
        setAuthMode("signin");
        document.getElementById("auth-email").focus();
    }

    authToggleMode.addEventListener("click", () => {
        setAuthMode(authMode === "signin" ? "signup" : "signin");
    });

    authLink.addEventListener("click", async event => {
        event.preventDefault();
        if (!supabaseClient) {
            showAuthGateError("Supabase could not connect. Check the internet connection and project configuration.");
            return;
        }

        if (!currentSession) {
            focusAuthForm();
            return;
        }

        try {
            const { error } = await supabaseClient.auth.signOut();
            if (error) {
                throw error;
            }
        } catch (error) {
            showState(`Could not sign out: ${error.message}`, true);
        }
    });

    authForm.addEventListener("submit", async event => {
        event.preventDefault();
        if (!supabaseClient) {
            showAuthGateError("Supabase is not connected. Check the project configuration.");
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
                return;
            }

            const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
            if (error) {
                throw error;
            }
            setSession(data.session);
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
            showAuthGateError("The Supabase library did not load. Check your internet connection and reload.");
            return;
        }
        if (!config || !config.url || !config.publishableKey) {
            authLink.textContent = "Sign in";
            showAuthGateError("Supabase project configuration is missing.");
            return;
        }

        supabaseClient = window.supabase.createClient(config.url, config.publishableKey);
        const { data, error } = await supabaseClient.auth.getSession();
        if (error) {
            authLink.textContent = "Sign in";
            showAuthGateError(`Could not restore your sign-in session: ${error.message}`);
            return;
        }
        setSession(data.session);
        supabaseClient.auth.onAuthStateChange((_event, session) => {
            setSession(session);
        });
    }

    initializeSupabase().catch(error => {
        authLink.textContent = "Sign in";
        showAuthGateError(`Could not connect to Supabase: ${error.message}`);
    });
})();
