"use client";

import "@livekit/components-styles";
import { useEffect, useRef, useState } from "react";
import { ConnectionQuality, ConnectionState, RoomEvent, Track, type Participant } from "livekit-client";
import { LiveKitRoom, ParticipantTile, RoomAudioRenderer, useConnectionState, useRoomContext, useTracks } from "@livekit/components-react";
import { Loader2, Maximize, Minimize, Video as VideoIcon } from "lucide-react";
import { RoomControls } from "./room-controls";
import { ReactionsOverlay } from "./reactions-overlay";
import { Button } from "@/components/ui/button";

// Students are always issued canPublish: false server-side
// (livekitService.ts's generateToken) and VideoRoom below never requests
// audio/video capture on connect, so the local participant never actually
// publishes a Camera track. But useTracks's withPlaceholder option still
// synthesizes a placeholder TrackReference for ANY participant — local
// included — that hasn't published a source marked withPlaceholder: true
// (confirmed against @livekit/components-react's internal placeholder
// logic, not assumed). Left unfiltered, that placeholder for the student's
// own never-published camera was exactly the "pointless second tile" bug.
// Filtering out the local participant is what actually fixes it — removing
// the auto-publish props alone is not enough.
const isTeacherParticipant = (p: Participant) => p.attributes?.role === "teacher" || p.identity.toLowerCase().includes("teacher");
// The teacher's OBS stream joins as its own participant "obs-<classId>".
const isObsParticipant = (p: Participant) => p.identity.startsWith("obs-");
const initials = (name?: string) =>
  (name || "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "T";

// Teacher presence (as the mobile app, 2026-10-05). While the teacher's
// connection is down their video is frozen/black (LiveKit keeps them for a
// while, connection quality "lost") or gone; after 3s of that, and with no
// live OBS stream, the video area says they may be back any moment instead.
// The student's own reconnect shows "Reconnecting…" instead.
function useTeacherPresence() {
  const room = useRoomContext();
  const connectionState = useConnectionState();
  const [, setTick] = useState(0);
  const teacherSeen = useRef(false);
  const [showAway, setShowAway] = useState(false);

  useEffect(() => {
    const bump = () => setTick((n) => n + 1);
    const events = [
      RoomEvent.ParticipantConnected,
      RoomEvent.ParticipantDisconnected,
      RoomEvent.ConnectionQualityChanged,
      RoomEvent.ParticipantAttributesChanged,
      RoomEvent.TrackPublished,
      RoomEvent.TrackUnpublished,
      RoomEvent.TrackSubscribed,
      RoomEvent.TrackUnsubscribed,
      RoomEvent.TrackMuted,
      RoomEvent.TrackUnmuted,
    ] as const;
    events.forEach((e) => room.on(e, bump));
    return () => {
      events.forEach((e) => room.off(e, bump));
    };
  }, [room]);

  const remotes = Array.from(room.remoteParticipants.values());
  const teacher = remotes.find(isTeacherParticipant);
  const obsLive = remotes.some((p) => isObsParticipant(p) && Array.from(p.videoTrackPublications.values()).some((pub) => !!pub.track && !pub.isMuted));
  const away = connectionState === ConnectionState.Connected && !obsLive && (!teacher || teacher.connectionQuality === ConnectionQuality.Lost);
  if (teacher) teacherSeen.current = true;

  // Debounced so a momentary dip or a quick rejoin doesn't flash it.
  useEffect(() => {
    if (!away) {
      setShowAway(false);
      return;
    }
    const t = setTimeout(() => setShowAway(true), 3000);
    return () => clearTimeout(t);
  }, [away]);

  return { reconnecting: connectionState === ConnectionState.Reconnecting, showAway, teacherSeen: teacherSeen.current };
}

function RoomLayout({
  handRaised,
  onToggleHand,
  onLeave,
  teacherName,
}: {
  handRaised: boolean;
  onToggleHand: () => void;
  onLeave: () => void;
  teacherName?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const presence = useTeacherPresence();

  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
      // An OBS (WHIP ingress) video may be published without a camera/
      // screen-share source tag — include it so it can be found below.
      { source: Track.Source.Unknown, withPlaceholder: false },
    ],
    { onlySubscribed: false }
  ).filter((t) => !t.participant.isLocal);

  // The teacher's OBS stream joins as its own participant "obs-<classId>".
  // When it has real video (not a withPlaceholder stand-in), it's the
  // teacher's chosen main view — it used to lose to the teacher's camera.
  // Then screen share, then camera — same precedence the previous
  // GridLayout gave those implicitly via sort order.
  const teacherTrack =
    tracks.find((t) => t.participant.identity.startsWith("obs-") && !!t.publication?.track && t.publication.kind === Track.Kind.Video) ??
    tracks.find((t) => t.source === Track.Source.ScreenShare) ??
    tracks.find((t) => t.source === Track.Source.Camera);

  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      await containerRef.current.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  };

  return (
    <div className="relative flex h-full flex-col bg-zinc-950">
      <div ref={containerRef} className="relative flex-1 overflow-hidden bg-zinc-950">
        {teacherTrack ? (
          <ParticipantTile trackRef={teacherTrack} className="h-full" />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-zinc-500">
            <VideoIcon className="size-10" />
            <p className="text-sm">Waiting for teacher&apos;s video...</p>
          </div>
        )}
        {presence.reconnecting ? (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-zinc-950/80 text-zinc-200" role="status">
            <Loader2 className="size-8 animate-spin" />
            <p className="text-sm font-medium">Reconnecting…</p>
          </div>
        ) : presence.showAway ? (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-zinc-950 px-6 text-center" role="status">
            <div className="flex size-20 items-center justify-center rounded-full bg-zinc-800 text-2xl font-bold text-zinc-200">{initials(teacherName)}</div>
            {presence.teacherSeen ? (
              <>
                <p className="text-base font-semibold text-white">Teacher got disconnected</p>
                <p className="text-sm text-zinc-400">They might be back any moment. Stay in the class.</p>
              </>
            ) : (
              <p className="text-base font-semibold text-white">Waiting for the teacher to join</p>
            )}
          </div>
        ) : null}
        <ReactionsOverlay />
        <Button
          type="button"
          size="icon"
          variant="secondary"
          className="absolute right-3 top-3 z-20 rounded-full shadow-lg"
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
        >
          {isFullscreen ? <Minimize className="size-4" /> : <Maximize className="size-4" />}
        </Button>
      </div>
      <RoomAudioRenderer />
      <RoomControls handRaised={handRaised} onToggleHand={onToggleHand} onLeave={onLeave} />
    </div>
  );
}

// The video surface is a deliberate dark exception to the app's light theme
// (blueprint §6) — mobile does the same for the same reason: video tiles
// need contrast, and it's scoped to just this component, not the
// surrounding page chrome (see the room page, which keeps its own light
// header/sidebar).
export function VideoRoom({
  serverUrl,
  token,
  handRaised,
  onToggleHand,
  onLeave,
  onDisconnected,
  onError,
  teacherName,
}: {
  serverUrl: string;
  token: string;
  teacherName?: string;
  handRaised: boolean;
  onToggleHand: () => void;
  onLeave: () => void;
  onDisconnected?: () => void;
  onError?: (error: Error) => void;
}) {
  return (
    <LiveKitRoom
      serverUrl={serverUrl}
      token={token}
      connect
      audio={false}
      video={false}
      onDisconnected={onDisconnected}
      onError={onError}
      className="h-full"
    >
      <RoomLayout handRaised={handRaised} onToggleHand={onToggleHand} onLeave={onLeave} teacherName={teacherName} />
    </LiveKitRoom>
  );
}
