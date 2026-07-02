import { useState, useEffect, useCallback, useRef } from "react";
import {
  loadGuestCredentials,
  saveGuestCredentials,
  clearGuestCredentials,
  fetchGuestLiveData,
  type GuestCredentials,
  type GuestLiveReading,
} from "@/lib/guestMonitoring";

const POLLING_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const STALE_THRESHOLD_MS = 15 * 60 * 1000; // 15 minutes

export interface UseGuestMonitoringReturn {
  credentials: GuestCredentials | null;
  latestReading: GuestLiveReading | null;
  isConnected: boolean;
  isLoading: boolean;
  isFetching: boolean;
  fetchError: string | null;
  refresh: () => Promise<void>;
  saveCredentials: (creds: GuestCredentials) => Promise<void>;
  clearCredentials: () => Promise<void>;
}

export function useGuestMonitoring(): UseGuestMonitoringReturn {
  const [credentials, setCredentials] = useState<GuestCredentials | null>(null);
  const [latestReading, setLatestReading] = useState<GuestLiveReading | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastFetchRef = useRef<number>(0);

  const isConnected = credentials !== null;

  // Load credentials from IndexedDB on mount
  useEffect(() => {
    loadGuestCredentials()
      .then((creds) => {
        setCredentials(creds);
        setIsLoading(false);
      })
      .catch(() => {
        setIsLoading(false);
      });
  }, []);

  // Fetch live data
  const refresh = useCallback(async () => {
    if (!credentials) return;

    // Rate limit: don't fetch more than once per minute
    if (Date.now() - lastFetchRef.current < 60 * 1000) return;
    lastFetchRef.current = Date.now();

    setIsFetching(true);
    setFetchError(null);

    try {
      const reading = await fetchGuestLiveData(credentials);
      setLatestReading(reading);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setFetchError(msg);
    } finally {
      setIsFetching(false);
    }
  }, [credentials]);

  // Set up polling when connected
  useEffect(() => {
    if (!isConnected) {
      if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; }
      return;
    }

    // Immediate first fetch
    refresh();

    pollingRef.current = setInterval(refresh, POLLING_INTERVAL_MS);
    return () => {
      if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; }
    };
  }, [isConnected, refresh]);

  const saveCredentials = useCallback(async (creds: GuestCredentials) => {
    await saveGuestCredentials(creds);
    setCredentials(creds);
    setFetchError(null);
  }, []);

  const clearCredentialsHandler = useCallback(async () => {
    await clearGuestCredentials();
    setCredentials(null);
    setLatestReading(null);
    setFetchError(null);
  }, []);

  return {
    credentials,
    latestReading,
    isConnected,
    isLoading,
    isFetching,
    fetchError,
    refresh,
    saveCredentials,
    clearCredentials: clearCredentialsHandler,
  };
}