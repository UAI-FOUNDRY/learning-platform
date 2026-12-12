import { useContext } from 'react';
import { ShellContext } from '../components/layout/ShellContext';

/** Catalog pages also live inside the learner area (/learner/courses); links should stay there. */
export function useCatalogBase() {
  const inShell = useContext(ShellContext);
  return { inShell, base: inShell ? '/learner/courses' : '/courses' };
}
