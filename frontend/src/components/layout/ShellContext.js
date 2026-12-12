import { createContext } from 'react';

/** True inside DashboardShell, so page wrappers can skip their own outer padding. */
export const ShellContext = createContext(false);
