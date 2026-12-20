import type { RoomResponse, RoomState, SeasonDef } from "@/lib/data/types";
import type { TabId } from "@/lib/shared";

export interface ScreenProps {
  season: SeasonDef;
  state: RoomState;
  me: RoomResponse["me"];
  onAction: (
    action: string,
    payload?: Record<string, unknown>,
  ) => Promise<{ ok: boolean; error?: string }>;
  busy: boolean;
  onGoTab: (tab: TabId) => void;
  onViewMatch: (id: string) => void;
  onViewPlayer: (id: string) => void;
}
