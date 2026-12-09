import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { supabase, signInWithGoogle } from '../services/supabase/client';
import { Mark, Wordmark } from '../components/brand/Mark';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

interface LoginPageProps {
    initialMode?: 'signin' | 'signup';
    initialEmail?: string;
    onBack?: () => void;
}

export const LoginPage = ({ initialMode = 'signin', initialEmail = '', onBack }: LoginPageProps) => {
    const [email, setEmail] = useState(initialEmail);
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [isSignUp, setIsSignUp] = useState(initialMode === 'signup');

    const handleGoogle = async () => {
        setError('');
        const { error } = await signInWithGoogle();
        if (error) setError(error.message);
    };

    const handleForgot = async () => {
        if (!email) {
            setError('Enter your email first, then choose "Forgot password".');
            return;
        }
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
        setError(error ? error.message : 'If that address has an account, a reset link is on its way.');
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            if (isSignUp) {
                const { data, error } = await supabase.auth.signUp({ email, password });
                if (error) throw error;
                if (!data.session) {
                    setError('Account created. Check your email and confirm the address, then sign in.');
                    setIsSignUp(false);
                }
            } else {
                const { error } = await supabase.auth.signInWithPassword({ email, password });
                if (error) throw error;
            }
        } catch (err: any) {
            setError(err.message || 'Authentication failed');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen grid lg:grid-cols-2 bg-ground">
            <div className="hidden lg:flex flex-col justify-between bg-[var(--soot)] text-white p-12">
                <div className="flex items-center gap-3">
                    <Mark size={32} />
                    <Wordmark className="text-white" />
                </div>
                <div>
                    <p className="font-display font-light text-[56px] leading-[1.02] tracking-[-0.02em] max-w-[11ch]">
                        Every rupee, in its place.
                    </p>
                    <p className="mt-6 text-[17px] text-[#b9bcc4] max-w-[34ch] leading-relaxed">
                        Import a bank statement, let it sort itself, and see where the month went.
                    </p>
                </div>
                <p className="text-sm text-[#8b909b]">Your data stays in your own account.</p>
            </div>

            <div className="flex items-center justify-center p-6 sm:p-12">
                <div className="w-full max-w-[380px] animate-in">
                    {onBack && (
                        <button
                            onClick={onBack}
                            className="mb-10 inline-flex items-center gap-2 text-sm text-[var(--muted)] hover:text-[var(--text)] transition-colors"
                        >
                            <ArrowLeft size={16} /> Back to home
                        </button>
                    )}
                    <h1 className="page-title">{isSignUp ? 'Create your account' : 'Welcome back'}</h1>
                    <p className="page-sub mb-8">
                        {isSignUp ? 'Start tracking in a couple of minutes.' : 'Sign in to pick up where you left off.'}
                    </p>

                    <Button type="button" variant="outline" size="lg" className="w-full" onClick={handleGoogle}>
                        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" className="mr-2.5">
                            <path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.8-2.1 5.1-4.5 6.7v5.5h7.3c4.3-3.9 6.5-9.7 6.5-16.2z" />
                            <path fill="#34A853" d="M24 46c6.1 0 11.2-2 14.9-5.5l-7.3-5.5c-2 1.4-4.6 2.2-7.6 2.2-5.8 0-10.8-3.9-12.5-9.2H4v5.7C7.7 41.1 15.3 46 24 46z" />
                            <path fill="#FBBC05" d="M11.5 28c-.4-1.4-.7-2.8-.7-4.5s.3-3.1.7-4.5v-5.7H4C2.4 16.5 1.5 20.1 1.5 24s.9 7.5 2.5 10.7L11.5 28z" />
                            <path fill="#EA4335" d="M24 10.8c3.3 0 6.2 1.1 8.5 3.3l6.4-6.4C35.200 4.100 30.100 2 24 2 15.300 2 7.700 6.900 4 14.300l7.500 5.700c1.700-5.300 6.700-9.200 12.500-9.200z" />
                        </svg>
                        Continue with Google
                    </Button>

                    <div className="flex items-center gap-3 my-6 text-[13px] text-[var(--muted)]" aria-hidden="true">
                        <span className="flex-1 h-px bg-[var(--control)]" />or use email<span className="flex-1 h-px bg-[var(--control)]" />
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <Input
                            label="Email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@example.com"
                            autoComplete="email"
                            required
                        />
                        <Input
                            label="Password"
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="At least 6 characters"
                            autoComplete={isSignUp ? 'new-password' : 'current-password'}
                            required
                            minLength={6}
                        />

                        {!isSignUp && (
                            <button type="button" onClick={handleForgot} className="text-sm text-[var(--muted)] hover:text-[var(--text)] underline underline-offset-4 decoration-[var(--control)]">
                                Forgot password
                            </button>
                        )}

                        {error && (
                            <div
                                role="alert"
                                className={`text-sm rounded-md px-3 py-2.5 ${
                                    (error.startsWith('Account created') || error.includes('reset link')) ? 'bg-[var(--data-soft)] text-[#14573a]' : 'bg-[#fdecea] text-[#831c1e]'
                                }`}
                            >
                                {error}
                            </div>
                        )}

                        <Button type="submit" isLoading={loading} size="lg" className="w-full">
                            {isSignUp ? 'Create account' : 'Sign in'}
                        </Button>
                    </form>

                    <p className="mt-6 text-sm text-[var(--muted)]">
                        {isSignUp ? 'Already have an account?' : "New to FinanceTrackr?"}{' '}
                        <button
                            onClick={() => {
                                setIsSignUp(!isSignUp);
                                setError('');
                            }}
                            className="text-[var(--text)] font-medium underline underline-offset-4 decoration-[var(--control)] hover:decoration-[var(--text)]"
                        >
                            {isSignUp ? 'Sign in' : 'Create an account'}
                        </button>
                    </p>
                </div>
            </div>
        </div>
    );
};
