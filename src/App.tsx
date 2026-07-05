import { AnimatePresence, motion } from "framer-motion";
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Toaster, toast } from "sonner";
import { SpaceCanvas, useCanvas } from "@/components/canvas/SpaceCanvas";
import { SearchPalette } from "@/components/search/SearchPalette";
import { SettingsMenu } from "@/components/shell/SettingsMenu";
import { EdgeDrawer } from "@/components/shell/EdgeDrawer";
import { ChatOrb } from "@/components/chat/ChatOrb";
import { ChatOverlay } from "@/components/chat/ChatOverlay";
import { WriteView } from "@/components/write/WriteView";
import type { Tab } from "@/components/shell/TabBar";
import {
  getMeta,
  setMeta,
  listBuckets,
  type Bucket,
  type Profile,
} from "@/lib/db";
import { getOrCreateProfile } from "@/lib/profile";
import { useAnalysis } from "@/hooks/useAnalysis";
import { useNotesData } from "@/hooks/useNotes";
import { useChat } from "@/hooks/useChat";
import { prefersReducedMotion } from "@/lib/motion";

const AnalyticsView = lazy(() =>
  import("@/components/analytics/AnalyticsView").then((m) => ({
    default: m.AnalyticsView,
  }))
);

export default function App() {
  const [tab, setTab] = useState<Tab>("write");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [reduced, setReduced] = useState<boolean>(prefersReducedMotion());
  const [streamDirection, setStreamDirection] = useState<"top" | "bottom">(
    "top"
  );
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(null);
  const [buckets, setBuckets] = useState<Bucket[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [streamVisible, setStreamVisible] = useState(false);
  const [bucketFilter, setBucketFilter] = useState<string | null>(null);
  const [bhActive, setBhActive] = useState(false);

  const { notes, analyses, save, remove, refresh } = useNotesData();
  const canvas = useCanvas();
  const chat = useChat();

  const streamTimer = useRef<number | undefined>(undefined);

  const fullRefresh = useCallback(async () => {
    await refresh();
    setBuckets(await listBuckets());
    setProfile(await getOrCreateProfile());
  }, [refresh]);

  const { enqueue } = useAnalysis(fullRefresh);

  useEffect(() => {
    void getMeta<boolean>("reducedMotion").then((v) => {
      if (v !== undefined) setReduced(v);
    });
    void getMeta<"top" | "bottom">("streamDirection").then((v) => {
      if (v !== undefined) setStreamDirection(v);
    });
    void getMeta<number>("lastBackupAt").then((v) => {
      if (v !== undefined) setLastBackupAt(v);
    });
    fullRefresh();
  }, [fullRefresh]);

  useEffect(() => {
    if (profile && canvas) {
      canvas.setMood(profile.moodBaseline.rollingSentiment);
    }
  }, [profile, canvas]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const showStream = useCallback((sticky: boolean = false) => {
    setStreamVisible(true);
    if (streamTimer.current) window.clearTimeout(streamTimer.current);
    if (!sticky) {
      streamTimer.current = window.setTimeout(
        () => setStreamVisible(false),
        2500
      );
    }
  }, []);

  const toggleReduced = (v: boolean) => {
    setReduced(v);
    void setMeta("reducedMotion", v);
  };

  const toggleStreamDirection = (v: "top" | "bottom") => {
    setStreamDirection(v);
    void setMeta("streamDirection", v);
  };

  const handleSave = async (text: string) => {
    const note = await save(text);
    setBhActive(true);
    toast("saved", { description: "analyzing in the background…" });
    enqueue(note);
    window.setTimeout(() => setBhActive(false), 2800);

    if ((notes.length + 1) % 25 === 0) {
      canvas?.triggerMilestoneComet();
    }

    window.setTimeout(() => fullRefresh(), 5000);
  };

  const selectNote = (id: string) => {
    setSearchOpen(false);
    setTab("write");
    setBucketFilter(null);
    showStream(true);
    setHighlight(id);
    window.setTimeout(() => setHighlight(null), 2200);
  };

  const handleBucketFilter = (id: string | null) => {
    setBucketFilter(id);
    if (id) {
      setTab("write");
      showStream(true);
    } else {
      setStreamVisible(false);
    }
  };

  const bucketMap = new Map<string, { label: string; color: string }>();
  for (const b of buckets) {
    bucketMap.set(b.id, { label: b.label, color: b.color });
  }

  const filteredNotes = bucketFilter
    ? notes.filter((n) => n.bucketId === bucketFilter)
    : notes;

  const sortedNotes =
    streamDirection === "bottom"
      ? [...filteredNotes].reverse()
      : filteredNotes;

  return (
    <SpaceCanvas reduced={reduced}>
      <div className="flex h-[100dvh] flex-col">
        <EdgeDrawer
          open={drawerOpen}
          onOpen={() => setDrawerOpen(true)}
          onClose={() => setDrawerOpen(false)}
          tab={tab}
          onTabChange={(t) => {
            setTab(t);
            setDrawerOpen(false);
          }}
          onSearch={() => {
            setSearchOpen(true);
            setDrawerOpen(false);
          }}
          onSettings={() => {
            setSettingsOpen(true);
            setDrawerOpen(false);
          }}
        />

        <main className="flex-1 overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -8 }}
              transition={
                reduced
                  ? { duration: 0 }
                  : { duration: 0.22, ease: "easeOut" }
              }
              className="h-full"
            >
              {tab === "write" ? (
                <WriteView
                  notes={sortedNotes}
                  analyses={analyses}
                  onSave={handleSave}
                  onDelete={remove}
                  highlight={highlight}
                  buckets={bucketMap}
                  streamVisible={streamVisible}
                  bucketFilter={bucketFilter}
                  onClearFilter={() => handleBucketFilter(null)}
                />
              ) : (
                <Suspense
                  fallback={
                    <div className="grid place-items-center py-24 text-xs text-faint">
                      loading…
                    </div>
                  }
                >
                  <AnalyticsView
                    analyses={analyses}
                    buckets={buckets}
                    profile={profile}
                    onBucketFilter={handleBucketFilter}
                  />
                </Suspense>
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <ChatOrb onOpen={() => setChatOpen(true)} hidden={bhActive} />
      <ChatOverlay
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        chat={chat.chat}
        messages={chat.messages}
        onSend={chat.send}
        loading={chat.loading}
        history={chat.history}
        onSelectChat={chat.selectChat}
        onNewChat={chat.newChat}
      />

      <SearchPalette
        notes={notes}
        analyses={analyses}
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelect={selectNote}
      />
      <SettingsMenu
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        reduced={reduced}
        onToggleReduced={toggleReduced}
        onImported={fullRefresh}
        streamDirection={streamDirection}
        onToggleStreamDirection={toggleStreamDirection}
        lastBackupAt={lastBackupAt}
      />

      <Toaster
        theme="dark"
        position="bottom-center"
        toastOptions={{
          style: {
            background: "rgba(10,10,12,0.9)",
            border: "1px solid rgba(255,255,255,0.1)",
            color: "#f5f5f7",
          },
        }}
      />
    </SpaceCanvas>
  );
}
