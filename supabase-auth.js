(() => {
    const authLink = document.getElementById("auth-link");
    const authGate = document.getElementById("auth-gate");
    const authGateStatus = document.getElementById("auth-gate-status");
    const authForm = document.getElementById("auth-form");
    const resetRequestForm = document.getElementById("reset-request-form");
    const updatePasswordForm = document.getElementById("update-password-form");
    const authTitle = document.getElementById("auth-title");
    const authFeedback = document.getElementById("auth-feedback");
    const resetFeedback = document.getElementById("reset-feedback");
    const updateFeedback = document.getElementById("update-feedback");
    const authState = document.getElementById("auth-state");
    const authSubmit = document.getElementById("auth-submit");
    const authToggleMode = document.getElementById("auth-toggle-mode");
    const authPassword = document.getElementById("auth-password");
    const forgotPasswordLink = document.getElementById("forgot-password-link");
    let supabaseClient = null;
    let currentSession = null;
    let authMode = "signin";
    let recoveryMode = false;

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
        forgotPasswordLink.hidden = signingUp;
        authFeedback.hidden = true;
    }

    function showAuthForm(mode) {
        recoveryMode = false;
        resetRequestForm.hidden = true;
        updatePasswordForm.hidden = true;
        authForm.hidden = false;
        authGateStatus.hidden = false;
        authGateStatus.textContent = "Sign in or create an account to continue to the website.";
        setAuthMode(mode);
    }

    function showResetRequestForm() {
        authForm.hidden = true;
        updatePasswordForm.hidden = true;
        resetRequestForm.hidden = false;
        authTitle.textContent = "Reset your password";
        authGateStatus.textContent = "Enter your account email and we will send you a password reset link.";
        authGateStatus.hidden = false;
        resetFeedback.hidden = true;
        document.getElementById("reset-email").value = document.getElementById("auth-email").value.trim();
    }

    function showUpdatePasswordForm() {
        recoveryMode = true;
        setSiteLocked(true);
        authForm.hidden = true;
        resetRequestForm.hidden = true;
        updatePasswordForm.hidden = false;
        authTitle.textContent = "Choose a new password";
        authGateStatus.textContent = "Your email link is verified. Enter and confirm your new password.";
        authGateStatus.hidden = false;
        updateFeedback.hidden = true;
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
            if (recoveryMode) {
                setSiteLocked(true);
                return;
            }
            setSiteLocked(false);
            authForm.hidden = true;
            resetRequestForm.hidden = true;
            updatePasswordForm.hidden = true;
            authGateStatus.hidden = true;
            showState(`Signed in as ${session.user.email}`, false);
            return;
        }
        setSiteLocked(true);
        authGateStatus.hidden = false;
        authGateStatus.textContent = "Sign in or create an account to continue to the website.";
        authForm.hidden = !supabaseClient;
        resetRequestForm.hidden = true;
        updatePasswordForm.hidden = true;
        authState.hidden = true;
        authState.textContent = "";
    }

    function showAuthGateError(message) {
        authGateStatus.textContent = message;
        authGateStatus.hidden = false;
        authForm.hidden = true;
    }

    function focusAuthForm() {
        showAuthForm("signin");
        document.getElementById("auth-email").focus();
    }

    document.querySelectorAll(".password-toggle").forEach(toggle => {
        toggle.addEventListener("click", () => {
            const passwordInput = document.getElementById(toggle.getAttribute("aria-controls"));
            const shouldShow = passwordInput.type === "password";
            passwordInput.type = shouldShow ? "text" : "password";
            toggle.setAttribute("aria-label", shouldShow ? "Hide password" : "Show password");
            toggle.setAttribute("aria-pressed", String(shouldShow));
            toggle.querySelector(".eye-icon").hidden = shouldShow;
            toggle.querySelector(".eye-off-icon").hidden = !shouldShow;
            passwordInput.focus();
        });
    });

    forgotPasswordLink.addEventListener("click", showResetRequestForm);
    document.getElementById("reset-back").addEventListener("click", () => showAuthForm("signin"));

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

    resetRequestForm.addEventListener("submit", async event => {
        event.preventDefault();
        if (!supabaseClient) {
            resetFeedback.textContent = "Supabase is not connected. Check the project configuration.";
            resetFeedback.dataset.error = "true";
            resetFeedback.hidden = false;
            return;
        }

        const submitButton = document.getElementById("reset-submit");
        submitButton.disabled = true;
        resetFeedback.hidden = true;
        const email = document.getElementById("reset-email").value.trim();
        const redirectTo = new URL(window.location.pathname, window.location.origin);
        redirectTo.hash = "update-password";

        try {
            const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
                redirectTo: redirectTo.toString()
            });
            if (error) {
                throw error;
            }
            resetFeedback.textContent = "If an account exists for that email, a password reset link has been sent.";
            resetFeedback.dataset.error = "false";
            resetFeedback.hidden = false;
        } catch (error) {
            resetFeedback.textContent = error.message || "Could not send the reset email. Please try again.";
            resetFeedback.dataset.error = "true";
            resetFeedback.hidden = false;
        } finally {
            submitButton.disabled = false;
        }
    });

    updatePasswordForm.addEventListener("submit", async event => {
        event.preventDefault();
        const newPassword = document.getElementById("new-password").value;
        const confirmPassword = document.getElementById("confirm-password").value;
        if (newPassword !== confirmPassword) {
            updateFeedback.textContent = "The passwords do not match.";
            updateFeedback.dataset.error = "true";
            updateFeedback.hidden = false;
            return;
        }
        if (!supabaseClient || !recoveryMode || !currentSession) {
            updateFeedback.textContent = "This reset link is invalid or expired. Request a new password reset email.";
            updateFeedback.dataset.error = "true";
            updateFeedback.hidden = false;
            return;
        }

        const submitButton = document.getElementById("update-password-submit");
        submitButton.disabled = true;
        updateFeedback.hidden = true;
        try {
            const { error } = await supabaseClient.auth.updateUser({ password: newPassword });
            if (error) {
                throw error;
            }

            recoveryMode = false;
            history.replaceState(null, "", window.location.pathname + window.location.search);
            setSession(currentSession);
            showState("Your password has been updated.", false);
        } catch (error) {
            updateFeedback.textContent = error.message || "Could not update your password. Request a new reset email if the link expired.";
            updateFeedback.dataset.error = "true";
            updateFeedback.hidden = false;
        } finally {
            submitButton.disabled = false;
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
        supabaseClient.auth.onAuthStateChange((event, session) => {
            if (event === "PASSWORD_RECOVERY" && session) {
                currentSession = session;
                showUpdatePasswordForm();
                return;
            }
            if (recoveryMode) {
                currentSession = session;
                return;
            }
            setSession(session);
        });

        const recoveryRedirect = window.location.hash.includes("update-password")
            || new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery"
            || new URL(window.location.href).searchParams.has("code");
        const { data, error } = await supabaseClient.auth.getSession();
        if (error) {
            authLink.textContent = "Sign in";
            if (recoveryRedirect) {
                showAuthForm("signin");
                showFeedback(`Could not validate the reset link: ${error.message}`, true);
                return;
            }
            showAuthGateError(`Could not restore your sign-in session: ${error.message}`);
            return;
        }

        if (recoveryRedirect && data.session) {
            currentSession = data.session;
            showUpdatePasswordForm();
            return;
        }
        if (recoveryRedirect && !data.session) {
            showAuthForm("signin");
            showFeedback("This password reset link is invalid or expired. Request a new one.", true);
            return;
        }
        setSession(data.session);
    }

    initializeSupabase().catch(error => {
        authLink.textContent = "Sign in";
        showAuthGateError(`Could not connect to Supabase: ${error.message}`);
    });
})();
