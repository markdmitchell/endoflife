import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  PRESET_FLEETS,
  loadLocalFleets,
  saveFleetLocally,
  deleteFleetLocally,
  syncFleetToSupabase,
  fetchSupabaseFleets,
  getFleetsTableClient,
  type FleetInventory,
} from "@/lib/fleets";
import type { SbomParsedEnvironment } from "@/lib/sbom";
import { toast } from "sonner";

const ACTIVE_FLEET_KEY = "endoflife_active_fleet_id_v1";

export function useFleets(
  currentEnvironments: SbomParsedEnvironment[],
  onSwitchFleet: (fleet: FleetInventory) => void,
) {
  const [localFleets, setLocalFleets] = useState<FleetInventory[]>([]);
  const [cloudFleets, setCloudFleets] = useState<FleetInventory[]>([]);
  const [selectedFleetId, setSelectedFleetId] = useState<string>(() => {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage.getItem(ACTIVE_FLEET_KEY) || PRESET_FLEETS[0]!.id;
    }
    return PRESET_FLEETS[0]!.id;
  });
  const [userId, setUserId] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  // Load local fleets on mount
  useEffect(() => {
    setLocalFleets(loadLocalFleets());
  }, []);

  // Watch auth state & load cloud fleets
  useEffect(() => {
    let active = true;
    async function checkAuthAndLoad() {
      const { data: auth } = await supabase.auth.getUser();
      if (!active) return;
      const user = auth.user;
      if (user) {
        setUserId(user.id);
        const serverFleets = await fetchSupabaseFleets(user.id);
        if (active) setCloudFleets(serverFleets);
      } else {
        setUserId(null);
        setCloudFleets([]);
      }
    }
    void checkAuthAndLoad();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUserId(session.user.id);
        void fetchSupabaseFleets(session.user.id).then((serverFleets) => {
          if (active) setCloudFleets(serverFleets);
        });
      } else {
        setUserId(null);
        setCloudFleets([]);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // Combined fleet list: Presets + Cloud fleets + Local fleets
  const fleets = useMemo(() => {
    const list: FleetInventory[] = [...PRESET_FLEETS];

    // Add Cloud fleets (deduplicate against presets)
    for (const cf of cloudFleets) {
      if (!list.some((f) => f.id === cf.id || f.name === cf.name)) {
        list.push(cf);
      }
    }

    // Add Local fleets (deduplicate against presets and cloud)
    for (const lf of localFleets) {
      if (!list.some((f) => f.id === lf.id || f.name === lf.name)) {
        list.push(lf);
      }
    }

    return list;
  }, [cloudFleets, localFleets]);

  const selectedFleet = useMemo(() => {
    return fleets.find((f) => f.id === selectedFleetId) || PRESET_FLEETS[0]!;
  }, [fleets, selectedFleetId]);

  const selectFleet = useCallback(
    (id: string) => {
      const target = fleets.find((f) => f.id === id);
      if (!target) return;
      setSelectedFleetId(id);
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(ACTIVE_FLEET_KEY, id);
      }
      onSwitchFleet(target);
      toast.info(`Switched to fleet: ${target.name} (${target.environments.length} assets)`);
    },
    [fleets, onSwitchFleet],
  );

  const saveCurrentAsFleet = useCallback(
    async (
      name: string,
      description: string = "",
      sourceType: FleetInventory["sourceType"] = "Custom",
    ): Promise<FleetInventory> => {
      setIsSyncing(true);
      const newFleetId = `fleet-${Date.now()}`;
      const newFleet: FleetInventory = {
        id: newFleetId,
        name: name.trim(),
        description: description.trim(),
        sourceType,
        isSample: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        environments: currentEnvironments.map((env, i) => ({
          ...env,
          id: `fleet-env-${Date.now()}-${i}`,
          deployment_env: env.deployment_env || name.trim(),
        })),
      };

      // 1. Save locally
      const updatedLocal = saveFleetLocally(newFleet);
      setLocalFleets(updatedLocal);

      // 2. If authenticated, sync to Supabase
      if (userId) {
        const result = await syncFleetToSupabase(newFleet, userId);
        if (result.success) {
          toast.success(`Fleet "${newFleet.name}" saved to database and local cache.`);
        } else {
          toast.warning(`Fleet saved locally (cloud sync notice: ${result.error}).`);
        }
      } else {
        toast.success(`Fleet "${newFleet.name}" saved to local storage.`);
      }

      setSelectedFleetId(newFleetId);
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(ACTIVE_FLEET_KEY, newFleetId);
      }
      setIsSyncing(false);
      return newFleet;
    },
    [currentEnvironments, userId],
  );

  const deleteCustomFleet = useCallback(
    async (fleetId: string) => {
      const target = fleets.find((f) => f.id === fleetId);
      if (!target) return;
      if (target.isSample) {
        toast.error("Default preset fleets cannot be deleted.");
        return;
      }

      // 1. Delete from local storage
      const updatedLocal = deleteFleetLocally(fleetId);
      setLocalFleets(updatedLocal);

      // 2. Delete from cloud if authenticated
      if (userId) {
        try {
          await getFleetsTableClient()
            .from("fleets")
            .delete()
            .eq("owner_id", userId)
            .eq("name", target.name);
        } catch {
          // Ignore
        }
        await supabase
          .from("environment_inventories")
          .delete()
          .eq("owner_id", userId)
          .eq("environment", target.name);
      }

      // 3. Fallback to default preset
      setSelectedFleetId(PRESET_FLEETS[0]!.id);
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(ACTIVE_FLEET_KEY, PRESET_FLEETS[0]!.id);
      }
      onSwitchFleet(PRESET_FLEETS[0]!);
      toast.success(`Deleted fleet: ${target.name}`);
    },
    [fleets, onSwitchFleet, userId],
  );

  const renameFleet = useCallback(
    async (fleetId: string, newName: string, newDescription?: string) => {
      const target = fleets.find((f) => f.id === fleetId);
      if (!target || target.isSample) {
        toast.error("Preset fleets cannot be renamed.");
        return;
      }
      const updated: FleetInventory = {
        ...target,
        name: newName.trim(),
        ...(newDescription !== undefined
          ? { description: newDescription.trim() }
          : target.description !== undefined
            ? { description: target.description }
            : {}),
        updatedAt: new Date().toISOString(),
      };
      const updatedLocal = saveFleetLocally(updated);
      setLocalFleets(updatedLocal);

      if (userId) {
        await syncFleetToSupabase(updated, userId);
      }
      onSwitchFleet(updated);
      toast.success(`Fleet renamed to "${updated.name}".`);
    },
    [fleets, onSwitchFleet, userId],
  );

  return {
    fleets,
    selectedFleet,
    selectedFleetId,
    selectFleet,
    saveCurrentAsFleet,
    renameFleet,
    deleteCustomFleet,
    isSyncing,
    isAuthenticated: Boolean(userId),
  };
}
