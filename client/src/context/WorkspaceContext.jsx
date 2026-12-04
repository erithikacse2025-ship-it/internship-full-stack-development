import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { workspaceApi } from '../api/workspaceApi';
import { useAuth } from './AuthContext';

const WorkspaceContext = createContext(null);

export function WorkspaceProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [workspaces, setWorkspaces] = useState([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState(
    () => localStorage.getItem('teamflow_active_workspace') || ''
  );
  const [loading, setLoading] = useState(false);

  const loadWorkspaces = useCallback(async () => {
    if (!isAuthenticated) {
      setWorkspaces([]);
      return;
    }
    setLoading(true);
    try {
      const list = await workspaceApi.list();
      setWorkspaces(list);
      setActiveWorkspaceId((prev) => {
        if (prev && list.some((w) => w._id === prev)) return prev;
        return '';
      });
    } catch {
      // handled silently if unauthenticated
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadWorkspaces();
  }, [loadWorkspaces]);

  const selectWorkspace = (workspaceId) => {
    setActiveWorkspaceId(workspaceId);
    if (workspaceId) {
      localStorage.setItem('teamflow_active_workspace', workspaceId);
    } else {
      localStorage.removeItem('teamflow_active_workspace');
    }
  };

  const activeWorkspace = workspaces.find((w) => w._id === activeWorkspaceId) || null;

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        activeWorkspaceId,
        activeWorkspace,
        selectWorkspace,
        loadWorkspaces,
        loading,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider');
  return ctx;
}
