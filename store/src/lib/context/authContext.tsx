"use client";

import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import { useRouter } from 'next/navigation';
// Auth context for managing user authentication state
// Provides login, logout, and user info to the app
type User = {
    // User object structure
    id: string;
    name: string;
    role: string;
};

type AuthContextType = {
    // Auth context value type
    user: User | null;
    login: (user: User) => void;
    logout: () => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const bindTrackerUser = (id: string) => {
    // اتصال userId به AI Tracker برای پیوند session به مشتری
    try {
        (window as any).aiTracker?.setUserId?.(id);
        (window as any).__AIS_USER_ID__ = id;
    } catch (err) {
        // tracker نصب نیست
    }
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
    // State for the current user
    const [user, setUser] = useState<User | null>(null);
    const router = useRouter();

    useEffect(() => {
        // On page load, if user was already in localStorage, restore it
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const parsed = JSON.parse(storedUser);
            setUser(parsed);
            bindTrackerUser(parsed.id);
        }
    }, []);

    const login = (userData: User) => {
        // Log in and save user to localStorage
        setUser(userData);
        localStorage.setItem('user', JSON.stringify(userData));
        bindTrackerUser(userData.id);
    };

    const logout = () => {
        // Log out and clear user/token from localStorage
        setUser(null);
        localStorage.removeItem('user');
        localStorage.removeItem('token');
        try {
            (window as any).aiTracker?.clearUserId?.();
        } catch (err) {
            // tracker نیست
        }
        router.push('/login');
    };

    return (
        // Provide auth context to children
        <AuthContext.Provider value={{ user, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = (): AuthContextType => {
    // Custom hook to use auth context
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
