import React, { useState, useEffect } from 'react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { supabase } from '../../services/supabase/client';
import { Badge } from '../../components/ui/Badge';

const Row = ({ title, description, children, muted = false }: { title: string; description: string; children: React.ReactNode; muted?: boolean }) => (
    <section className="grid grid-cols-1 md:grid-cols-[minmax(0,280px)_minmax(0,1fr)] gap-4 md:gap-10">
        <div>
            <div className="flex items-center gap-2">
                <h2 className="text-base font-medium text-[var(--text)]">{title}</h2>
                {muted && <Badge variant="secondary" size="sm">Coming soon</Badge>}
            </div>
            <p className="text-sm text-muted-foreground mt-1">{description}</p>
        </div>
        <div className="bg-white rounded-lg border border-[var(--line)] p-5 md:p-6 space-y-4">
            {children}
        </div>
    </section>
);

const Toggle = ({ on, label }: { on: boolean; label: string }) => (
    <div className="flex items-center justify-between">
        <span className="text-sm text-[var(--text)]">{label}</span>
        <div role="switch" aria-checked={on} aria-label={label} aria-disabled="true"
            className={`h-4 w-7 rounded-full relative ${on ? 'bg-[var(--ink)]' : 'bg-[var(--control)]'}`}>
            <div className={`h-3 w-3 bg-white rounded-full absolute top-0.5 ${on ? 'right-0.5' : 'left-0.5'}`} />
        </div>
    </div>
);


export const SettingsPage = () => {
    const [user, setUser] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

    // Form State
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    useEffect(() => {
        const loadUser = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                setUser(user);
                setFullName(user.user_metadata?.full_name || '');
                setEmail(user.email || '');
            }
        };
        loadUser();
    }, []);

    const handleUpdateProfile = async () => {
        setLoading(true);
        setMessage(null);
        try {
            const { error } = await supabase.auth.updateUser({
                data: { full_name: fullName }
            });

            if (error) throw error;
            setMessage({ type: 'success', text: 'Profile updated successfully' });
        } catch (error: any) {
            setMessage({ type: 'error', text: error.message });
        } finally {
            setLoading(false);
        }
    };

    const handleUpdatePassword = async () => {
        if (!password) return;
        if (password.length < 6) {
            setMessage({ type: 'error', text: 'Use at least 6 characters for the password.' });
            return;
        }
        setLoading(true);
        setMessage(null);
        try {
            const { error } = await supabase.auth.updateUser({
                password: password
            });

            if (error) throw error;
            setMessage({ type: 'success', text: 'Password updated successfully' });
            setPassword('');
        } catch (error: any) {
            setMessage({ type: 'error', text: error.message });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-10 animate-in max-w-4xl mx-auto pb-10">
            <div>
                <h1 className="page-title">Settings</h1>
                <p className="page-sub">Manage your account and preferences.</p>
            </div>

            {message && (
                <div role="status" className={`p-4 rounded-lg text-sm ${message.type === 'success' ? 'bg-[var(--data-soft)] text-[var(--positive)]' : 'bg-[#fdecea] text-[var(--negative)]'}`}>
                    {message.text}
                </div>
            )}

            <div className="space-y-10 stagger">
                <Row title="Profile" description="Update your account details.">
                    <Input
                        label="Email address"
                        value={email}
                        disabled
                        placeholder="your@email.com"
                    />
                    <Input
                        label="Full name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="John Doe"
                    />
                    <div className="flex justify-end pt-2">
                        <Button variant="primary" onClick={handleUpdateProfile} isLoading={loading}>
                            Save changes
                        </Button>
                    </div>
                </Row>

                <Row title="Security" description="Manage your password.">
                    <Input
                        label="New password"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                    />
                    <div className="flex justify-end pt-2">
                        <Button variant="secondary" onClick={handleUpdatePassword} isLoading={loading} disabled={!password}>
                            Update password
                        </Button>
                    </div>
                </Row>

                <Row title="Preferences" description="Customise your application experience." muted>
                    <div className="space-y-4 pointer-events-none opacity-60">
                        <Toggle on={false} label="Dark mode" />
                        <Toggle on={true} label="Email notifications" />
                    </div>
                </Row>
            </div>
        </div>
    );
};
